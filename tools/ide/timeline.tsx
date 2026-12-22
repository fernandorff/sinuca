// Under the table: the result in one sentence, the shot from start to end with a mark for each moment, and the moments in words.
import { clsx } from 'clsx';
import { useEffect, useRef } from 'react';
import { verdict, type Moment, type Played } from '../lab/play.ts';
import { STEP } from '../lab/player.ts';
import type { LabCommand } from '../lab/protocol.ts';
import type { LabShot } from '../lab/shots.ts';
import { number } from './parts.tsx';

const seconds = (t: number) => `${number(t, 2)} s`;
const MARK: Record<Moment['kind'], string> = {
  hit: 'size-2 rounded-full bg-muted',
  cushion: 'h-2.5 w-[3px] bg-muted',
  pocket: 'size-3 rounded-full border-[3px] border-text bg-ground',
};
const MARK_NAME: Record<Moment['kind'], string> = { hit: 'Batida', cushion: 'Tabela', pocket: 'Caçapa' };

type Props = { shot: LabShot; played: Played; t: number; send: (m: LabCommand) => void };

export function Timeline({ shot, played, t, send }: Props) {
  const { duration, moments } = played;
  const now = Math.min(duration, Math.max(0, t));
  // the last moment already seen; a hair of slack, because a click asks for the moment itself
  const at = t < 0 ? -1 : moments.findLastIndex((m) => m.t <= t + 1e-6);
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLButtonElement>(null);
  // by hand, to move this box and nothing else of the page
  useEffect(() => {
    if (!box.current) return;
    if (!row.current) box.current.scrollTop = 0;
    else {
      const { offsetTop: top, offsetHeight: height } = row.current;
      const { scrollTop, clientHeight } = box.current;
      if (top - height < scrollTop || top + height * 2 > scrollTop + clientHeight) box.current.scrollTop = top - clientHeight / 2;
    }
  }, [at, shot]);
  const percent = (x: number) => `${(x / duration) * 100}%`;
  return (
    <section aria-label="A tacada no tempo" className="flex min-h-0 flex-col border-t border-line bg-panel">
      <p className="flex h-[50px] shrink-0 items-center border-b border-line px-3.5 text-[19px] font-semibold">
        <span className="min-w-0 flex-1 truncate">{verdict(shot, played)}</span>
        <span className="flex gap-4 text-[13px] font-normal text-muted">
          {(Object.keys(MARK) as Moment['kind'][]).map((k) => <span key={k} className="flex items-center gap-2"><i className={MARK[k]} />{MARK_NAME[k]}</span>)}
        </span>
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
      <div id="moments" ref={box} className="relative min-h-0 flex-1 overflow-y-auto pb-2 text-[13px]">
        <div className="sticky top-0 grid grid-cols-[82px_minmax(0,330px)_1fr] bg-panel px-3.5 py-1 text-xs font-semibold text-muted"><span>Tempo</span><span>O que acontece</span><span>Velocidade</span></div>
        {moments.map((m, i) => (
          <button key={i} type="button" ref={i === at ? row : undefined} aria-current={i === at} onClick={() => send({ cmd: 'seek', t: m.t })}
            className={clsx('grid w-full grid-cols-[82px_minmax(0,330px)_1fr] px-3.5 text-left leading-[23px] text-muted hover:bg-hover', i === at && 'bg-raised')}>
            <span className="font-mono tabular-nums">{seconds(m.t)}</span>
            <span className={clsx('truncate', i <= at && 'font-medium text-text')}>{m.text}</span>
            <span className="font-mono tabular-nums">{number(m.speed, 2)} m/s</span>
          </button>
        ))}
      </div>
    </section>
  );
}
