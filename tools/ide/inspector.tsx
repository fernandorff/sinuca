// The right panel: how the shot was taken, how it ends, and the numbers behind it. View only: a number changes when an agent
// changes its file.
import type { ReactNode } from 'react';
import { ITEM_NAME } from '../../src/shared/physics.ts';
import { MODES } from '../../src/shared/rules/index.ts';
import { SNOOKER } from '../../src/shared/table.ts';
import { ballName, pocketName, type Played } from '../lab/play.ts';
import type { LabShot } from '../lab/shots.ts';
import { numbersOf } from './numbers.ts';
import { number } from './parts.tsx';

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-t border-line px-3.5 pt-2.5 pb-2">
    <h3 className="pb-0.5 text-xs font-semibold text-muted">{title}</h3>
    {children}
  </section>
);
const Row = ({ name, value, unit }: { name: string; value: string; unit?: string }) => (
  <div className="flex min-h-7 items-center gap-1.5">
    <span className="flex-1 text-muted">{name}</span>
    <span className="font-mono tabular-nums">{value}</span>
    {unit !== undefined && <span className="w-9 text-xs text-muted">{unit}</span>}
  </div>
);

function spinOf({ spinX, spinY }: LabShot['shot']): string {
  const up = spinY > 0 ? `seguida ${number(spinY * 100)}%` : spinY < 0 ? `puxada ${number(-spinY * 100)}%` : '';
  const side = spinX ? `efeito à ${spinX > 0 ? 'direita' : 'esquerda'} ${number(Math.abs(spinX) * 100)}%` : '';
  return [up, side].filter(Boolean).join(' e ') || 'sem efeito';
}

export function Inspector({ shot, played }: { shot: LabShot; played: Played }) {
  const { power, item } = shot.shot;
  const falls = new Map<string, number>(); // two reds in the same pocket are one line
  for (const p of played.potted) {
    const text = `${ballName(shot.mode, p.ball)} cai ${pocketName(p.pocket)}`;
    falls.set(text, (falls.get(text) ?? 0) + 1);
  }
  const table = MODES[shot.mode].table === SNOOKER ? 'Mesa de snooker' : 'Mesa de pool';
  return (
    <aside id="inspector" tabIndex={-1} aria-label="Números da tacada" className="min-h-0 overflow-y-auto border-l border-line bg-panel outline-none">
      <div className="px-3.5 pt-3.5 pb-3">
        <h2 className="text-[15px] font-semibold">{shot.name}</h2>
        <p className="text-xs text-muted">{[table, `força ${number(power * 100)}%`, spinOf(shot.shot), item && ITEM_NAME[item].toLowerCase()].filter(Boolean).join(' · ')}</p>
      </div>
      <Group title="Resultado desta tacada">
        {[...falls].map(([text, times]) => <p key={text} className="flex min-h-7 items-center">{text}{times > 1 && `, ${times} vezes`}</p>)}
        {!played.potted.length && <p className="flex min-h-7 items-center text-muted">Nenhuma bola cai</p>}
        <Row name="Duração" value={number(played.duration, 2)} unit="s" />
      </Group>
      {numbersOf(shot.mode, item).map((g) => <Group key={g.name} title={g.name}>{g.rows.map((r) => <Row key={r.name} name={r.name} value={number(r.value)} unit={r.unit} />)}</Group>)}
      <p className="sticky bottom-0 border-t border-line bg-panel px-3.5 py-2.5 text-xs text-muted">Para mudar um número, peça a um agente.</p>
    </aside>
  );
}
