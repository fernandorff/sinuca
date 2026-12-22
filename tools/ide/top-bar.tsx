// The top bar: where you are, and the shot's Play, Pause, steps and speed. Every button keeps its place in every state.
import { clsx } from 'clsx';
import { ChevronRight, Pause, Play, Square, StepBack, StepForward } from 'lucide-react';
import { SPEEDS, type LabCommand, type LabState } from '../lab/protocol.ts';
import { Choice, Kbd, barButton, number } from './parts.tsx';

type Props = { shot: string; state: LabState | null; broken: boolean; send: (m: LabCommand) => void };

export function TopBar({ shot, state, broken, send }: Props) {
  const running = !!state?.running;
  const paused = !!state?.paused;
  const off = !state || broken;
  const mode = broken ? 'Com erro' : !state ? 'Carregando' : !running ? 'Parado' : paused ? 'Pausado' : 'Rodando';
  return (
    <header className="col-span-full flex items-center border-b border-line bg-panel pr-4">
      <span aria-hidden className="grid w-[67px] shrink-0 place-items-center">
        <span className="grid size-7 place-items-center rounded-full border border-line bg-black"><span className="grid size-3.5 place-items-center rounded-full bg-[#f4f1e8] text-[10px] leading-none font-semibold text-[#111]">8</span></span>
      </span>
      <nav aria-label="Onde você está" className="flex min-w-0 items-center gap-2 pl-4 text-muted">
        <span className="font-semibold text-text">Tacadas</span>
        <ChevronRight size={14} />
        <h1 className="truncate">{shot}</h1>
      </nav>
      <div className="mr-3.5 ml-auto flex shrink-0 items-center gap-1 rounded-lg border border-line bg-ground p-[3px]">
        <button type="button" disabled={off} onClick={() => send({ cmd: running ? 'stop' : 'play' })}
          className={clsx('inline-flex h-8 min-w-[92px] items-center justify-center gap-1.5 rounded-md px-2.5 font-semibold min-[1601px]:min-w-[168px]', running ? 'text-bad inset-ring inset-ring-bad enabled:hover:bg-hover' : 'bg-play text-on-play')}>
          {running ? <Square size={16} /> : <Play size={16} />}
          {running ? 'Parar' : 'Tocar'}
          <Kbd solid>Ctrl Enter</Kbd>
        </button>
        <button type="button" disabled={off || !running} aria-pressed={paused} onClick={() => send({ cmd: 'toggle' })} className={clsx(barButton, paused && 'font-semibold !text-play inset-ring inset-ring-play', 'min-w-[108px] min-[1601px]:min-w-[160px]')}>
          {paused ? <Play size={16} /> : <Pause size={16} />}
          {paused ? 'Continuar' : 'Pausar'}
          <Kbd>Espaço</Kbd>
        </button>
        <button type="button" disabled={off} title="Seta para a esquerda" onClick={() => send({ cmd: 'step', by: -1 })} className={barButton}><StepBack size={16} />Voltar um passo</button>
        <button type="button" disabled={off} title="Seta para a direita" onClick={() => send({ cmd: 'step', by: 1 })} className={barButton}><StepForward size={16} />Um passo</button>
        <span className="mx-1 h-6 w-px bg-line" />
        <span role="group" aria-label="Velocidade" className="flex">
          {SPEEDS.map((x) => <Choice key={x} on={state?.speed === x} disabled={off} onClick={() => send({ cmd: 'speed', value: x })} className="h-8 font-mono text-[13px]">{number(x)}x</Choice>)}
        </span>
      </div>
      <span role="status" className={clsx('flex w-[96px] shrink-0 items-center gap-2 font-semibold', broken ? 'text-bad' : running && !paused ? 'text-play' : running ? 'text-text' : 'text-muted')}>
        <span className="size-2 rounded-full bg-current" />
        {mode}
      </span>
    </header>
  );
}
