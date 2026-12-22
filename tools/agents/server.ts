// The agents' server: the MCP lines (stdio, one JSON a line) in front of lab.ts, which does the work in a process of its own.
// shortcut: only the handshake of 2025-11-25. Clients of the 2026-07-28 revision fall back to it when "server/discover" is an
// unknown method; use the official package when one stops doing so.
import { execFile } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const LAB = fileURLToPath(new URL('./lab.ts', import.meta.url));
const text = (description: string) => ({ type: 'string', description });
const file = { type: 'string', enum: ['physics', 'tables', 'modes'] };
const changes = {
  type: 'array',
  minItems: 1,
  description: 'Numbers to set, all or none.',
  items: { type: 'object', properties: { file, field: text('As in `numbers`: "cushionReturn", "pool.length".'), value: { type: ['number', 'string'] } }, required: ['file', 'field', 'value'], additionalProperties: false },
};
const version = text('The `version` of the last answer of `numbers`, `change` or `bring_back`. An old one is refused.');
const request = text('What the owner asked, in his own words, in Portuguese. It goes to a public repository: only about the game, no names.');
const input = (properties: object, required: string[] = []) => ({ type: 'object', properties, required, additionalProperties: false });

const TOOLS = [
  { name: 'numbers', description: 'Every number of the game that can be tuned: file, field, name on the screen, now, published and limits. Also the test shots, the history of changes and the `version` that a change needs.', inputSchema: input({}), annotations: { readOnlyHint: true } },
  {
    name: 'play',
    description: 'Plays the test shots with no screen and compares each one with the published game. Give `changes` to try numbers without writing them. Give `shot` for one shot in detail, with the address of its picture when the numbers are the ones in the files.',
    inputSchema: input({ shot: text('Id of a test shot, as "one-rail". Without it, a line for each of the 19.'), changes }),
    annotations: { readOnlyHint: true },
  },
  { name: 'change', description: 'Writes numbers in the files of the game, with a line in the history. The open IDE shows it by itself. Try with `play` first. It does not commit nor publish.', inputSchema: input({ changes, version, request, reason: text('Why this number, in simple Portuguese: what the owner will see on the table.') }, ['changes', 'version', 'request', 'reason']) },
  {
    name: 'bring_back',
    description: 'Brings one number back to what it was before its last change, or to the published one. It is a change too, with its own line in the history.',
    inputSchema: input({ file, field: text('As in `numbers`.'), to: { type: 'string', enum: ['before', 'published'] }, version, request }, ['file', 'field', 'to', 'version', 'request']),
  },
  { name: 'interface', description: 'Every whole screen and every 3D piece of the interface of the game: id, name, file, where it is used and the address that shows it live (`npm run ide` running; add &size=phone or &size=phone-side for the phone).', inputSchema: input({}), annotations: { readOnlyHint: true } },
];
const INSTRUCTIONS = `Tunes the numbers of the pool game Sinuquinha do Pix. The owner says how it feels ("a tabela está morta"); you find the number.
1. numbers: which one is it. 2. play with changes: try values, nothing is written. 3. change: write the one you chose, with his words. 4. play with shot: open the address in \`picture\` with the browser you already have (never start another one; it needs \`npm run ide\` running), wait for "Pausado" and take the picture. 5. Answer him in Portuguese with what changed and the picture. What to do before it goes live is in CLAUDE.md, "IDE para agentes".`;

type Message = { id?: number | string; method?: string; params?: { name?: string; arguments?: object; protocolVersion?: string } };
const send = (id: Message['id'], body: object) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: id ?? null, ...body })}\n`);

function call(id: Message['id'], name: string, args: object) {
  const child = execFile(process.execPath, [LAB, name, '-'], { windowsHide: true, timeout: 60_000, maxBuffer: 1e7 }, (failed, out, err) => {
    send(id, { result: { content: [{ type: 'text', text: out || err || String(failed) }], ...(failed ? { isError: true } : {}) } });
  });
  child.stdin!.on('error', () => {}); // it ended before reading: the answer above says why
  child.stdin!.end(JSON.stringify(args));
}

createInterface({ input: process.stdin }).on('line', (line) => {
  let m: Message;
  try {
    m = JSON.parse(line);
  } catch {
    return send(undefined, { error: { code: -32700, message: 'not JSON' } });
  }
  if (m?.id === undefined) return; // a notification has no answer
  if (m.method === 'initialize') send(m.id, { result: { protocolVersion: '2025-11-25', capabilities: { tools: {} }, serverInfo: { name: 'shot-lab', version: '1.0.0' }, instructions: INSTRUCTIONS } });
  else if (m.method === 'ping') send(m.id, { result: {} });
  else if (m.method === 'tools/list') send(m.id, { result: { tools: TOOLS } });
  else if (m.method !== 'tools/call') send(m.id, { error: { code: -32601, message: `unknown method ${m.method}` } });
  else if (!TOOLS.some((t) => t.name === m.params?.name)) send(m.id, { error: { code: -32602, message: `unknown tool ${m.params?.name}` } });
  else call(m.id, m.params!.name!, m.params!.arguments ?? {});
});
