// The bar of tools on the left, the same in all of them.
import { clsx } from 'clsx';
import { LayoutTemplate, Target } from 'lucide-react';

export const Mark = () => (
  <span aria-hidden className="grid w-[67px] shrink-0 place-items-center">
    <span className="grid size-7 place-items-center rounded-full border border-line bg-black"><span className="grid size-3.5 place-items-center rounded-full bg-[#f4f1e8] text-[10px] leading-none font-semibold text-[#111]">8</span></span>
  </span>
);

const TOOLS = [{ id: 'shots', name: 'Tacadas', icon: Target }, { id: 'interface', name: 'Interface', icon: LayoutTemplate }] as const;
export type ToolId = (typeof TOOLS)[number]['id'];

export const Tools = ({ tool, onTool }: { tool: ToolId; onTool: () => void }) => (
  <nav aria-label="Ferramentas" className="flex flex-col items-center gap-1 border-r border-line bg-panel py-2">
    {TOOLS.map((t) => (
      <button key={t.id} type="button" aria-current={t.id === tool} onClick={() => t.id !== tool && onTool()} className={clsx('flex h-[54px] w-[62px] flex-col items-center justify-center gap-1 rounded-md text-xs', t.id === tool ? 'bg-raised' : 'text-muted hover:bg-hover hover:text-text')}><t.icon size={20} />{t.name}</button>
    ))}
  </nav>
);
