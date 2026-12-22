// The left panel: the test shots by subject.
import { clsx } from 'clsx';
import { useEffect, useRef } from 'react';
import { LAB_SHOTS, type LabShot } from '../lab/shots.ts';

const GROUPS = [...new Set(LAB_SHOTS.map((s) => s.group))].map((name) => ({ name, shots: LAB_SHOTS.filter((s) => s.group === name) }));

export function ShotList({ shot, onPick }: { shot: LabShot; onPick: (s: LabShot) => void }) {
  const chosen = useRef<HTMLButtonElement>(null);
  // braces: new versions of Chrome return a promise here, which React would take for the clean-up
  useEffect(() => { chosen.current?.scrollIntoView({ block: 'nearest' }); }, [shot]);
  return (
    <aside aria-label="Tacadas" className="min-h-0 overflow-y-auto border-r border-line bg-panel pb-3">
      {GROUPS.map((g) => (
        <section key={g.name}>
          <h2 className="flex justify-between px-3.5 pt-3.5 pb-1 text-xs font-semibold text-muted">{g.name}<span className="font-mono font-normal">{g.shots.length}</span></h2>
          {g.shots.map((s) => (
            <button key={s.id} type="button" ref={s === shot ? chosen : undefined} aria-current={s === shot} onClick={() => onPick(s)}
              className={clsx('flex h-8 w-full scroll-my-10 items-center px-3.5 text-left', s === shot ? 'bg-edit-bg text-text' : 'text-muted hover:bg-hover hover:text-text')}>
              <span className="truncate">{s.name}</span>
            </button>
          ))}
        </section>
      ))}
    </aside>
  );
}
