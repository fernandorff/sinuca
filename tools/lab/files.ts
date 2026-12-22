// Where the numbers live, on disk and in the published game. Node only: the IDE's server and the agents' tools read with this.
// Like data.ts, it loads nothing of the game.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FILES, parseFile, parseHistory, type Data, type HistoryEntry } from './data.ts';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FOLDER = 'src/shared/data';
export const DIR = resolve(ROOT, FOLDER);
export const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });

export type Published = { data: Data; history: HistoryEntry[] };

// a push there publishes the game. null: a clone without it, and then there is nothing to compare with
export function readPublished(): Published | null {
  const show = (name: string) => git('show', `origin/main:${FOLDER}/${name}.json`);
  try {
    return { data: Object.fromEntries(FILES.map((f) => [f, parseFile(f, show(f))])) as Data, history: parseHistory(show('history')) };
  } catch {
    return null;
  }
}
