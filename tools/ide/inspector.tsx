// The right panel: how the shot was taken, how it ends, and the numbers behind it. View only: a number changes when an agent
// changes its file.
import { clsx } from 'clsx';
import { useState, type ReactNode } from 'react';
import { ITEM_NAME } from '../../src/shared/physics.ts';
import { cm, whiteApart } from '../lab/compare.ts';
import type { Change, DataAnswer } from '../lab/data.ts';
import { ballName, pocketName, type Played } from '../lab/play.ts';
import { tableOf, type LabShot } from '../lab/shots.ts';
import { History } from './history.tsx';
import { changeRow, errorText, numbersOf } from './numbers.ts';
import { number } from './parts.tsx';

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-t border-line px-3.5 pt-2.5 pb-2">
    <h3 className="pb-0.5 text-xs font-semibold text-muted">{title}</h3>
    {children}
  </section>
);
// was: the published number, only when it is another
const Row = ({ name, value, unit, was }: { name: string; value: string; unit?: string; was?: string }) => (
  <div className="relative flex min-h-7 items-center gap-1.5">
    {was !== undefined && <span className="absolute -left-2.5 size-1.5 rounded-full bg-edit"><span className="sr-only">mudou</span></span>}
    <span className={clsx('flex-1', was === undefined && 'text-muted')}>{name}</span>
    <span className="font-mono whitespace-nowrap tabular-nums">{was !== undefined && <span className="text-muted">{was} → </span>}<span className={clsx(was !== undefined && 'font-medium text-edit')}>{value}</span></span>
    {unit !== undefined && <span className="w-9 text-xs text-muted">{unit}</span>}
  </div>
);

const percent = (x: number) => `${Math.round(x * 100)}%`;
function spinOf({ spinX, spinY }: LabShot['shot']): string {
  const up = spinY > 0 ? `seguida ${percent(spinY)}` : spinY < 0 ? `puxada ${percent(-spinY)}` : '';
  const side = spinX ? `efeito à ${spinX > 0 ? 'direita' : 'esquerda'} ${percent(Math.abs(spinX))}` : '';
  return [up, side].filter(Boolean).join(' e ') || 'sem efeito';
}

// where each ball falls in the two games, side by side
function Beside({ shot, played, was }: { shot: LabShot; played: Played; was: Played }) {
  const balls = [...new Set([...played.potted, ...was.potted].map((p) => p.ball))];
  const where = (p: Played, ball: number) => {
    const fell = p.potted.find((x) => x.ball === ball);
    return fell ? `cai ${pocketName(fell.pocket)}` : 'não cai';
  };
  const lines = balls.map((b) => [ballName(shot.mode, b), where(played, b), where(was, b)]);
  const apart = whiteApart(played, was);
  return (
    <>
      <table className="w-full text-[13px]">
        <thead><tr className="text-xs text-muted"><th /><th className="py-1 pl-2 text-right font-normal">Agora</th><th className="py-1 pl-2 text-right font-normal">Publicado</th></tr></thead>
        <tbody>
          {[...lines, ['Duração', `${number(played.duration, 2)} s`, `${number(was.duration, 2)} s`]].map(([name, now, before], i) => (
            <tr key={i} className="border-line [&+tr]:border-t"><td className="py-1 text-muted">{name}</td><td className={clsx('py-1 pl-2 text-right', now !== before && 'font-medium text-edit')}>{now}</td><td className="py-1 pl-2 text-right text-muted">{before}</td></tr>
          ))}
        </tbody>
      </table>
      {!lines.length && <p className="py-1 text-muted">Nenhuma bola cai, nos dois jogos</p>}
      {apart !== null && apart > 0.01 && <p className="py-1 text-muted">A branca para a {cm(apart)} do ponto publicado</p>}
    </>
  );
}

// aiming: in "Eu jogo", before the shot: there is no result yet
type Props = { shot: LabShot; played: Played; was: Played | null; play: boolean; aiming: boolean; answer: DataAnswer; changes: Change[] };

export function Inspector({ shot, played, was, play, aiming, answer, changes }: Props) {
  const [tab, setTab] = useState<'numbers' | 'history'>('numbers');
  const { power, item } = shot.shot;
  const falls = new Map<string, number>(); // two reds in the same pocket are one line
  for (const p of played.potted) {
    const text = `${ballName(shot.mode, p.ball)} cai ${pocketName(p.pocket)}`;
    falls.set(text, (falls.get(text) ?? 0) + 1);
  }
  const table = tableOf(shot.mode) === 'snooker' ? 'Mesa de snooker' : 'Mesa de pool';
  return (
    <aside id="inspector" tabIndex={-1} aria-label="Números da tacada" className="min-h-0 overflow-y-auto border-l border-line bg-panel outline-none">
      <div className="px-3.5 pt-3.5 pb-3">
        <h2 className="text-[15px] font-semibold">{play ? 'Sua tacada' : shot.name}</h2>
        <p className="text-xs text-muted">{[table, !aiming && `força ${percent(power)}`, !aiming && spinOf(shot.shot), item && ITEM_NAME[item].toLowerCase()].filter(Boolean).join(' · ')}</p>
      </div>
      <div role="tablist" className="grid h-9 grid-cols-2 border-t border-line">
        {([['numbers', 'Números'], ['history', 'Histórico']] as const).map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={clsx('border-b-2', tab === id ? 'border-edit' : 'border-line text-muted hover:text-text')}>{name}</button>
        ))}
      </div>
      {tab === 'history' ? <History changes={changes} history={answer.history} /> : <>
      {Object.entries(answer.errors).filter(([file]) => file !== 'history').map(([file, wrong]) => <p key={file} className="mx-3.5 mt-3.5 text-bad">{errorText(file, wrong)}. A tela continua com os últimos números bons.</p>)}
      {changes.length > 0 && (
        <section className="m-3.5 rounded-lg bg-edit-bg px-3 pt-2.5 pb-3">
          <h3 className="text-xs font-semibold text-muted">Mudou agora, ainda não publicado</h3>
          {changes.slice(0, 3).map((c) => {
            const row = changeRow(c);
            return <p key={c.file + c.field} className="pt-1">{row.name}<span className="block font-mono text-2xl font-medium text-edit"><span className="font-normal text-muted">{row.was} → </span>{row.value}{row.unit && <span className="text-sm font-normal text-muted"> {row.unit}</span>}</span></p>;
          })}
          {changes.length > 3 && <p className="pt-1 text-xs text-muted">e mais {changes.length - 3}, no Histórico</p>}
        </section>
      )}
      {!aiming && <Group title="Resultado desta tacada">
        {was ? <Beside shot={shot} played={played} was={was} /> : <>
        {[...falls].map(([text, times]) => <p key={text} className="flex min-h-7 items-center">{text}{times > 1 && `, ${times} vezes`}</p>)}
        {!played.potted.length && <p className="flex min-h-7 items-center text-muted">Nenhuma bola cai</p>}
        <Row name="Duração" value={number(played.duration, 2)} unit="s" />
        </>}
      </Group>}
      {numbersOf(answer.now, answer.published, shot.mode, item).map((g) => <Group key={g.name} title={g.name}>{g.rows.map((r) => <Row key={r.name} {...r} />)}</Group>)}
      </>}
      <p className="sticky -bottom-px border-t border-line bg-panel px-3.5 py-2.5 text-xs text-muted">Para mudar um número, peça a um agente.</p>
    </aside>
  );
}
