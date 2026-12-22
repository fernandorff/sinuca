// The left panel: first the shots whose result is not the published one, then the others by subject.
import { clsx } from 'clsx';
import { useEffect, useRef } from 'react';
import type { Difference, ShotGroup } from '../lab/compare.ts';
import type { LabShot } from '../lab/shots.ts';

// play: in "Eu jogo" the chosen one is only where his table began
type Props = { shot: LabShot; play: boolean; groups: ShotGroup[]; marks: Map<string, Difference> | null; onPick: (id: string) => void };

export function ShotList({ shot, play, groups, marks, onPick }: Props) {
  const chosen = useRef<HTMLButtonElement>(null);
  // braces: new versions of Chrome return a promise here, which React would take for the clean-up
  useEffect(() => { chosen.current?.scrollIntoView({ block: 'nearest' }); }, [shot.id]);
  const moved = marks ? [...marks.values()].filter((m) => !m.same && !m.result).length : 0;
  const note = <p className="mx-3.5 mt-2 border-b border-line pb-3 text-xs text-muted">{moved === 1 ? 'Na tacada sem etiqueta' : `Nas ${moved} sem etiqueta`} caem as mesmas bolas, mas elas param em outro lugar.</p>;
  return (
    <aside aria-label="Tacadas" className="min-h-0 overflow-y-auto border-r border-line bg-panel pb-3">
      {moved > 0 && !groups[0].changed && note}
      {groups.map((g) => (
        <section key={g.name}>
          <h2 className={clsx('flex justify-between px-3.5 pt-3.5 pb-1 text-xs font-semibold', g.changed ? 'text-edit' : 'text-muted')}>{g.name}<span className="font-mono font-normal">{g.shots.length}</span></h2>
          {g.shots.map((s) => {
            const mark = marks?.get(s.id);
            return (
              <button key={s.id} type="button" ref={s.id === shot.id ? chosen : undefined} aria-current={s.id === shot.id} onClick={() => onPick(s.id)}
                className={clsx('flex w-full scroll-my-10 px-3.5 text-left', g.changed ? 'flex-col py-1.5' : 'h-8 items-center gap-2', s.id === shot.id ? (play ? 'text-text inset-ring inset-ring-line' : 'bg-edit-bg text-text') : g.changed ? 'hover:bg-hover' : 'text-muted hover:bg-hover hover:text-text')}>
                <span className={clsx(!g.changed && 'min-w-0 flex-1 truncate')}>{s.name}</span>
                {mark?.result ? <span className={clsx('shrink-0 text-xs', s.id === shot.id ? 'text-text' : 'text-edit')}>{mark.result}</span> : mark?.same && <span className="shrink-0 text-xs text-muted">igual</span>}
              </button>
            );
          })}
          {g.changed && moved > 0 && note}
        </section>
      ))}
    </aside>
  );
}
