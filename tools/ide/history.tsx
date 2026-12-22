// The inspector's second tab: every change of a number, the newest first. To bring one back he asks an agent.
import type { Change, HistoryEntry } from '../lab/data.ts';
import { changeRow, type Row } from './numbers.ts';

// "Quanto a tabela devolve 0,75 → 0,80"
export const Arrow = ({ row: { name, was, value, unit } }: { row: Row }) => (
  <>
    {name} <span className="font-mono whitespace-nowrap tabular-nums"><span className="text-muted">{was} → </span><span className="font-medium text-edit">{value}</span>{unit && ` ${unit}`}</span>
  </>
);

const day = (date: string) => new Date(date.length > 10 ? date : `${date}T12:00`).toLocaleString('pt-BR', date.length > 10 ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'short' });

const Entry = ({ when, change, request, reason }: { when: string; change: Pick<Change, 'file' | 'field' | 'before' | 'after'>; request?: string; reason?: string }) => (
  <li className="border-b border-line py-3 last:border-0">
    <p className="text-xs text-muted">{when}</p>
    <p className="pt-1"><Arrow row={changeRow(change)} /></p>
    {request && <p className="pt-1 text-[13px] text-muted">Pedido: “{request}”</p>}
    {reason && <p className="pt-1 text-[13px] text-muted">{reason}</p>}
  </li>
);

export function History({ changes, history }: { changes: Change[]; history: HistoryEntry[] }) {
  // a change with its own line in the history is told there, with who asked and why
  const told = (c: Change) => history.some((h) => h.file === c.file && h.field === c.field && h.after === c.after);
  const loose = changes.filter((c) => !told(c));
  if (!loose.length && !history.length) return <p className="p-3.5 text-muted">Nenhum número mudou desde que eles saíram do código, em 22/12/2026.</p>;
  return (
    <ol className="px-3.5">
      {loose.map((c) => <Entry key={c.file + c.field} when="Ainda não publicado, sem anotação" change={c} />)}
      {history.map((h, i) => {
        const pending = changes.some((c) => c.file === h.file && c.field === h.field && c.after === h.after);
        return <Entry key={i} when={`${day(h.date)}${pending ? ' · ainda não publicado' : ''}`} change={h} request={h.request} reason={h.reason} />;
      })}
    </ol>
  );
}
