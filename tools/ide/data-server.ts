// The IDE server's side of the numbers: gives the files as they are on disk and the published ones, and tells the pages when one
// moves. No route writes.
import { readFileSync, unwatchFile, watchFile } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { FILES, parseFile, parseHistory, type Data, type DataAnswer, type FileName, type HistoryEntry } from '../lab/data.ts';
import { DIR, ROOT, git, readPublished, type Published } from '../lab/files.ts';

// the name of the file, if it is one of ours. Windows does not care about upper and lower case in a path
function ours(path: string): string | null {
  const clean = path.split('?')[0];
  return clean.endsWith('.json') && resolve(dirname(clean)).toLowerCase() === DIR.toLowerCase() ? basename(clean, '.json') : null;
}

export function dataFiles(): Plugin {
  let published: Published | null = null;
  const good: Partial<Data> = {};
  let history: HistoryEntry[] = [];

  // one file as it is on disk; a broken one keeps the last good numbers, or the published ones if it never was good
  function readNumbers<F extends FileName>(file: F): string | null {
    try {
      good[file] = parseFile(file, readFileSync(resolve(DIR, `${file}.json`), 'utf8')) as Data[F];
      return null;
    } catch (e) {
      if (!good[file] && published) good[file] = published.data[file];
      return (e as Error).message;
    }
  }
  function readHistory(): string | null {
    try {
      history = parseHistory(readFileSync(resolve(DIR, 'history.json'), 'utf8'));
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  }
  async function answer(): Promise<DataAnswer> {
    const errors: DataAnswer['errors'] = {};
    for (const [name, read] of [...FILES.map((f) => [f, () => readNumbers(f)] as const), ['history', readHistory] as const]) {
      let wrong = read();
      if (wrong) {
        // perhaps caught in the middle of a save
        await new Promise((done) => setTimeout(done, 150));
        wrong = read();
      }
      if (wrong) errors[name] = wrong;
    }
    for (const f of FILES) if (!good[f]) throw new Error(`${f}.json: ${errors[f]}`);
    const live = new Set(published?.history.map((h) => JSON.stringify(h)));
    return { now: good as Data, published: published && published.data, errors, history: history.map((h) => ({ ...h, pending: !live.has(JSON.stringify(h)) })) };
  }

  return {
    name: 'data-files',
    configureServer(server) {
      const { moduleGraph, hot } = server.environments.client;
      published = readPublished();
      FILES.forEach(readNumbers);
      // git writes here whenever origin/main moves
      const log = resolve(ROOT, git('rev-parse', '--git-path', 'logs/refs/remotes/origin/main').trim());
      const moved = () => {
        published = readPublished();
        hot.send('lab:data');
      };
      watchFile(log, { interval: 2000 }, moved);
      // only its own: when Vite starts again, the old server closes after the new one is already watching
      server.httpServer?.on('close', () => unwatchFile(log, moved));
      server.middlewares.use('/lab/data', (req, res) => {
        const json = (x: unknown, status = 200) => void res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(x));
        if (req.method !== 'GET') return json('read only', 405);
        answer().then((a) => {
          // Vite's copy of the numbers goes away too: the table page loads the modules of the game again
          for (const f of FILES) for (const m of moduleGraph.getModulesByFile(resolve(DIR, `${f}.json`).replaceAll('\\', '/')) ?? []) moduleGraph.invalidateModule(m);
          json(a);
        }, (e: Error) => json(e.message, 500));
      });
    },
    // the modules of the page get the last good numbers, never a broken file
    load(id) {
      const name = ours(id) as FileName | null;
      return name && good[name] ? JSON.stringify(good[name]) : undefined;
    },
    // a saved file is an event for the pages, where Vite would reload them
    hotUpdate({ file }) {
      if (!ours(file)) return;
      if (this.environment.name === 'client') this.environment.hot.send('lab:data');
      return [];
    },
  };
}
