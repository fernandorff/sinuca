// Under the table: the result in one sentence, the shot from start to end with a mark for each moment, and the moments in words,
// each one beside what it is in the published game.
import { clsx } from 'clsx';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { besideOf, verdictBeside } from '../lab/compare.ts';
import type { Change } from '../lab/data.ts';
import { verdict, type Moment, type Played } from '../lab/play.ts';
import { STEP } from '../lab/player.ts';
import type { LabCommand } from '../lab/protocol.ts';
import type { LabShot } from '../lab/shots.ts';
import { Arrow } from './history.tsx';
import { changeRow } from './numbers.ts';
import { number } from './parts.tsx';

const seconds = (t: number) => `${number(t, 2)} s`;
const MARK: Record<Moment['kind'], string> = {
  hit: 'size-2 rounded-full bg-muted',
  cushion: 'h-2.5 w-[3px] bg-muted',
  pocket: 'size-3 rounded-full border-[3px] border-text bg-ground',
};
const MARK_NAME: Record<Moment['kind'], string> = { hit: 'Batida', cushion: 'Tabela', pocket: 'Caçapa' };

// was: the same shot in the published game, null while the numbers are the same. children: the buttons of "Eu jogo"
type Props = { shot: LabShot; played: Played; was: Played | null; changes: Change[]; t: number; send: (m: LabCommand) => void; children?: ReactNode };

export function Timeline({ shot, played, was, changes, t, send, children }: Props) {
  const { duration, moments } = played;
  const now = Math.min(duration, Math.max(0, t));
  // the last moment already seen; a hair of slack, because a click asks for the moment itself
  const at = t < 0 ? -1 : moments.findLastIndex((m) => m.t <= t + 1e-6);
  const beside = useMemo(() => was && besideOf(played, was), [played, was]);
  const [now1, before] = was ? verdictBeside(shot, played, was) : [verdict(shot, played), ''];
  const grid = was ? 'grid-cols-[82px_minmax(0,330px)_110px_minmax(150px,1fr)]' : 'grid-cols-[82px_minmax(0,330px)_1fr]';
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLButtonElement>(null);
  // by hand, to move this box and nothing else of the page
  useEffect(() => {
    if (!box.current) return;
    if (!row.current) box.current.scrollTop = 0;
    else {
      const { offsetTop: top, offsetHeight: height } = row.current;
      const { scrollTop, clientHeight } = box.current;
      if (top - height < scrollTop || top + height * 2 > scrollTop + clientHeight) box.current.scrollTop = Math.round((top - clientHeight / 2) / height) * height; // whole lines
    }
  }, [at, shot]);
  const percent = (x: number) => `${(x / duration) * 100}%`;
  return (
    <section aria-label="A tacada no tempo" className="flex min-h-0 flex-col border-t border-line bg-panel">
      <p className="flex h-[50px] shrink-0 items-center border-b border-line px-3.5 text-[19px] font-semibold">
        <span className={clsx('min-w-0 flex-1 truncate', before && 'max-[1600px]:text-base max-[1600px]:leading-tight')}>{now1} {before && <span className="ml-2 font-normal text-muted max-[1600px]:ml-0 max-[1600px]:block max-[1600px]:truncate max-[1600px]:text-[13px]">{before}</span>}</span>
        {children ?? (changes.length > 0 && <span className="shrink-0 pl-4 max-[1600px]:hidden text-sm font-normal text-muted"><Arrow row={changeRow(changes[0])} />{changes.length > 1 && ` e mais ${changes.length - 1}`}</span>)}
      </p>
      <div className="flex h-11 shrink-0 items-center gap-3.5 border-b border-line px-3.5 font-mono text-[13px] text-muted tabular-nums">
        <span className="w-14 text-right font-medium text-text">{seconds(now)}</span>
        <div className="relative h-[26px] flex-1">
          <span className="absolute inset-x-0 top-[11px] h-1 rounded-full bg-hover" />
          <span className="absolute top-[11px] left-0 h-1 rounded-full bg-play" style={{ width: percent(now) }} />
          {moments.map((m, i) => <span key={i} className={clsx('absolute top-[13px] -translate-1/2', MARK[m.kind], m.kind === 'pocket' && 'z-1')} style={{ left: percent(m.t) }} />)}
          <input type="range" aria-label="Momento da tacada" aria-valuetext={seconds(now)} min={0} max={duration} step={STEP / 4} value={now} onChange={(e) => send({ cmd: 'seek', t: Number(e.target.value) })} className="time absolute inset-0 z-2 w-full" />
        </div>
        <span className="w-14">{seconds(duration)}</span>
      </div>
      <div id="moments" ref={box} className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto pb-2 text-[13px]">
        <div className={clsx('sticky top-0 grid bg-panel px-3.5 py-1 text-xs font-semibold text-muted', grid)}>
          <span>Tempo</span><span>O que acontece</span>{was && <span>Velocidade</span>}
          <span className="flex justify-between">{was ? 'No jogo publicado' : 'Velocidade'}
            <span className={clsx('flex gap-4 font-normal', was && 'max-[1600px]:hidden')}>{(Object.keys(MARK) as Moment['kind'][]).map((k) => <span key={k} className="flex items-center gap-2"><i className={MARK[k]} />{MARK_NAME[k]}</span>)}</span>
          </span>
        </div>
        {moments.map((m, i) => (
          <button key={i} type="button" ref={i === at ? row : undefined} aria-current={i === at} onClick={() => send({ cmd: 'seek', t: m.t })}
            className={clsx('grid w-full px-3.5 text-left leading-[23px] text-muted hover:bg-hover', grid, i === at && 'bg-raised')}>
            <span className="font-mono tabular-nums">{seconds(m.t)}</span>
            <span className={clsx('truncate', i <= at && 'font-medium text-text')}>{m.text}{m.all.length > 1 && `, ${m.all.length} vezes`}</span>
            <span className="font-mono tabular-nums">{number(m.speed, 2)} m/s</span>
            {beside && <span className={clsx('truncate', beside[i] !== 'igual' && 'text-edit')}>{beside[i]}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}
