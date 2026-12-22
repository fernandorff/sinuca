// The "Interface" tool: every whole screen and every 3D piece of the game, live in an iframe, with where it lives and where it is used.
import { clsx } from 'clsx';
import { Check, ChevronRight, Copy, Monitor, RotateCcw, Search, Smartphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PieceId } from '../../src/client/ui3d/pieces.ts';
import { TOKENS } from '../../src/client/ui3d/materials.ts';
import { CATALOG, usesOf, type Entry } from '../pieces/catalog.ts';
import { Choice, barButton } from './parts.tsx';
import { Mark, Tools } from './tools.tsx';

const SIZES = [
  { id: 'computer', name: 'Computador', w: 1920, h: 1080, icon: Monitor },
  { id: 'phone', name: 'Celular em pé', w: 390, h: 844, icon: Smartphone },
  { id: 'phone-side', name: 'Celular deitado', w: 844, h: 390, icon: Smartphone },
] as const;
type SizeId = (typeof SIZES)[number]['id'];
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const h2 = 'flex justify-between px-3.5 pt-3.5 pb-1 text-xs font-semibold text-muted';

export function Interface({ onTool }: { onTool: () => void }) {
  const [asked] = useState(() => new URLSearchParams(location.search));
  const [entry, setEntry] = useState<Entry>(() => CATALOG.find((e) => e.id === asked.get('show')) ?? CATALOG.find((e) => e.id === 'my-turn')!);
  const [size, setSize] = useState<SizeId>(() => SIZES.find((s) => s.id === asked.get('size'))?.id ?? 'computer');
  const [words, setWords] = useState('');
  const [copied, setCopied] = useState('');
  const [turn, setTurn] = useState(0); // another one mounts the same thing again
  const [live, setLive] = useState<PieceId[] | null>(null); // the pieces the open page really has
  const [error, setError] = useState('');
  const chosen = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });

  const { w, h } = SIZES.find((s) => s.id === size)!;
  // a piece has no screen of its own: on the computer it takes the room there is
  const free = entry.kind === 'piece' && size === 'computer';
  const scale = free ? 1 : Math.min(1, room.w / w, room.h / h);
  const address = `?show=${entry.id}${size === 'computer' ? '' : `&size=${size}`}`;
  const src = `/tools/pieces/?show=${entry.id}&n=${turn}`;
  const found = CATALOG.filter((e) => plain(`${e.name} ${e.id} ${e.group} ${e.about}`).includes(plain(words)));
  const groups = [...new Set(found.map((e) => e.group))].map((name) => ({ name, entries: found.filter((e) => e.group === name) }));
  const wrong = entry.kind === 'screen' && live ? [...live.filter((p) => !entry.pieces.includes(p)), ...entry.pieces.filter((p) => !live.includes(p))] : [];
  const related = entry.kind === 'piece' ? usesOf(entry.id) : CATALOG.filter((e) => e.kind === 'piece' && entry.pieces.includes(e.id));

  const open = (e: Entry) => {
    setLive(null);
    setError('');
    setEntry(e);
  };
  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(() => {
      setCopied(text);
      setTimeout(() => setCopied((was) => (was === text ? '' : was)), 1500);
    }, () => setCopied(''));

  useEffect(() => {
    history.replaceState(null, '', address);
    document.title = `${entry.name} · IDE da Sinuquinha`;
    chosen.current?.scrollIntoView({ block: 'nearest' });
    // for the agents: the whole list and what is on the screen now
    Object.assign(window, { gameInterface: { catalog: CATALOG, tokens: TOKENS, sizes: SIZES, current: { id: entry.id, size } } });
  }, [address, entry, size]);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setRoom({ w: e.contentRect.width, h: e.contentRect.height }));
    watch.observe(stage.current!);
    return () => watch.disconnect();
  }, []);

  function loaded(page: Document | null) {
    const names = [...(page?.querySelectorAll<HTMLElement>('[data-ui]') ?? [])].map((e) => e.dataset.ui as PieceId);
    setLive([...new Set(names)]);
    setError(page?.documentElement.classList.contains('ui3d') ? '' : 'A página não montou a interface. O motivo está no console do navegador.');
  }
  function move(e: React.KeyboardEvent) {
    const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!by || !found.length) return;
    e.preventDefault();
    open(found[(found.indexOf(entry) + by + found.length) % found.length]);
  }

  return (
    <div className="grid h-screen grid-cols-[68px_272px_minmax(0,1fr)_340px] grid-rows-[48px_minmax(0,1fr)_30px] max-[1600px]:grid-cols-[68px_240px_minmax(0,1fr)_300px]">
      <header className="col-span-full flex items-center border-b border-line bg-panel pr-3">
        <Mark />
        <nav aria-label="Onde você está" className="flex min-w-0 items-center gap-2 pl-4 whitespace-nowrap text-muted">
          <span className="font-semibold text-text">Interface</span><ChevronRight size={14} />{entry.group}<ChevronRight size={14} />
          <h1 className="truncate text-text">{entry.name}</h1>
        </nav>
        <span role="group" aria-label="Tamanho" className="ml-auto flex shrink-0 gap-1 rounded-lg border border-line bg-ground p-0.5">
          {SIZES.map((s) => (
            <Choice key={s.id} on={s.id === size} title={`${s.w} × ${s.h}`} onClick={() => setSize(s.id)} className="inline-flex items-center gap-1.5"><s.icon size={16} className={clsx(s.id === 'phone-side' && 'rotate-90')} />{s.name}</Choice>
          ))}
        </span>
        <button type="button" title="Monta de novo, com a animação de entrada" onClick={() => setTurn(turn + 1)} className={clsx(barButton, 'ml-3')}><RotateCcw size={16} />Repetir</button>
        <button type="button" onClick={() => copy(location.origin + location.pathname + address)} className={clsx(barButton, 'min-w-[124px]')}>{copied.startsWith('http') ? <Check size={16} /> : <Copy size={16} />}{copied.startsWith('http') ? 'Copiado' : 'Copiar link'}</button>
      </header>
      <Tools tool="interface" onTool={onTool} />
      <aside aria-label="Telas e peças" onKeyDown={move} className="flex min-h-0 flex-col border-r border-line bg-panel">
        <label className="m-2.5 mb-0 flex h-8 shrink-0 items-center gap-2 rounded-md border border-field bg-ground px-2 text-muted">
          <Search size={16} /><input value={words} onChange={(e) => setWords(e.target.value)} placeholder="Procurar" aria-label="Procurar telas e peças" className="min-w-0 flex-1 bg-transparent text-text outline-none placeholder:text-muted" />
        </label>
        <div className="mt-2.5 min-h-0 flex-1 overflow-y-auto border-t border-line pb-3">
          {groups.map((g) => (
            <section key={g.name}>
              <h2 className={h2}>{g.name}<span className="font-mono font-normal">{g.entries.length}</span></h2>
              {g.entries.map((e) => (
                <button key={e.id} type="button" ref={e === entry ? chosen : undefined} aria-current={e === entry} onClick={() => open(e)}
                  className={clsx('flex h-8 w-full scroll-my-10 items-center px-3.5 text-left', e === entry ? 'bg-edit-bg text-text' : 'text-muted hover:bg-hover hover:text-text')}><span className="truncate">{e.name}</span></button>
              ))}
            </section>
          ))}
          {!found.length && <p className="p-3.5 text-muted">Nada com esse nome.</p>}
        </div>
      </aside>
      <main ref={stage} className="relative min-h-0 min-w-0 overflow-hidden bg-stage">
        <iframe key={src} src={src} title={entry.name} onLoad={(e) => loaded(e.currentTarget.contentDocument)}
          style={free ? { width: '100%', height: '100%' } : { width: w, height: h, position: 'absolute', left: (room.w - w * scale) / 2, top: (room.h - h * scale) / 2, transform: `scale(${scale})`, transformOrigin: '0 0' }} />
        {error && <p role="alert" className="absolute inset-x-4 bottom-4 rounded-md border border-bad bg-panel p-3 text-bad">{error}</p>}
      </main>
      <aside aria-label="Sobre" className="min-h-0 overflow-y-auto border-l border-line bg-panel pb-4">
        <div className="border-b border-line px-3.5 py-3.5">
          <p className="text-[17px] font-semibold">{entry.name}</p>
          <p className="mt-1 text-muted">{entry.about}</p>
          <button type="button" title="Copiar o caminho" onClick={() => copy(entry.file)} className="mt-2.5 flex items-center gap-2 font-mono text-[13px] text-muted hover:text-text">{entry.file}{copied === entry.file ? <Check size={14} /> : <Copy size={14} />}</button>
        </div>
        <h2 className={h2}>{entry.kind === 'piece' ? 'Usada em' : 'Peças desta tela'}<span className="font-mono font-normal">{related.length}</span></h2>
        <div className="flex flex-wrap gap-1.5 px-3.5 pt-1">
          {related.map((e) => <button key={e.id} type="button" onClick={() => open(e)} className="h-7 rounded-md bg-raised px-2.5 text-[13px] hover:bg-hover">{e.name}</button>)}
        </div>
        {!related.length && <p className="px-3.5 text-muted">Só no vídeo da mesa, que não entra nas telas de exemplo.</p>}
        {wrong.length > 0 && <p role="alert" className="px-3.5 pt-3 text-bad">O catálogo não bate com a tela: {wrong.join(', ')}. Corrija em <span className="font-mono text-[13px]">tools/pieces/catalog.ts</span>.</p>}
        <h2 className={clsx(h2, 'mt-3 border-t border-line')}>Materiais<span className="font-normal">clique para copiar</span></h2>
        <div className="grid grid-cols-2 gap-x-2 px-2 pt-1">
          {Object.entries(TOKENS).map(([name, value]) => (
            <button key={name} type="button" title={`Copiar ${value}`} onClick={() => copy(value)} className="flex h-9 items-center gap-2 rounded-md px-1.5 text-left hover:bg-hover">
              <span className="size-5 shrink-0 rounded border border-field" style={{ background: value }} /><span className="min-w-0 flex-1 truncate">{name}</span>{copied === value ? <Check size={14} /> : <span className="font-mono text-[11px] text-muted">{value}</span>}
            </button>
          ))}
        </div>
      </aside>
      <footer className="col-span-full flex items-center gap-6 border-t border-line bg-panel px-3 text-xs text-muted">
        <span className="font-mono">src/client/ui3d/</span>
        <span>{CATALOG.filter((e) => e.kind === 'screen').length} telas e {CATALOG.filter((e) => e.kind === 'piece').length} peças, com jogadores de exemplo</span>
        {!free && <span className="ml-auto font-mono tabular-nums">{w} × {h} · {Math.round(scale * 100)}%</span>}
      </footer>
    </div>
  );
}
