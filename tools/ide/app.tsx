// The IDE's shell: tools, top bar, list of shots, the table in an iframe with the timeline under it, inspector and status bar.
import { clsx } from 'clsx';
import { Maximize, Target } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { playShot } from '../lab/play.ts';
import { LAB_SHOTS, type LabShot } from '../lab/shots.ts';
import { onKey } from './ide-keys.ts';
import { Inspector } from './inspector.tsx';
import { Choice, barButton } from './parts.tsx';
import { ShotList } from './shot-list.tsx';
import { Timeline } from './timeline.tsx';
import { TopBar } from './top-bar.tsx';
import { useLab } from './use-lab.ts';

// the shot lives in the address: a reload stays in place, and an agent can point him to one
const asked = new URLSearchParams(location.search).get('shot');
const FIRST = LAB_SHOTS.find((s) => s.id === asked) ?? LAB_SHOTS.find((s) => s.id === 'one-rail')!;
const page = (id: string, view: string, speed: number) => `/tools/lab/?shot=${id}&view=${view}&speed=${speed}`;

export function App() {
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const lab = useLab(frame);
  const [{ shot, src }, setPlaying] = useState({ shot: FIRST, src: page(FIRST.id, 'top', 1) });
  const played = useMemo(() => playShot(shot), [shot]);
  // while the next shot loads, the state is still of the last one
  const state = lab.state && (lab.state.shot === shot.id ? lab.state : { ...lab.state, running: true, paused: false, t: -1 });
  const view = state?.view ?? 'top';
  const running = !!state?.running;

  const show = (next: LabShot) => {
    if (next === shot) return;
    lab.clearError();
    setPlaying({ shot: next, src: page(next.id, view, state?.speed ?? 1) });
    history.replaceState(null, '', `?shot=${next.id}`);
  };
  // the browser may refuse full screen without a click
  const fullscreen = () => void (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen())?.catch(() => {});

  // one listener for the shell and one for the table's page, always calling the latest actions
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => onKey(e, {
      playOrStop: () => lab.send({ cmd: running ? 'stop' : 'play' }),
      pause: () => lab.send({ cmd: 'toggle' }),
      fullscreen,
      step: (by) => lab.send({ cmd: 'step', by }),
      move: (by) => show(LAB_SHOTS[(LAB_SHOTS.indexOf(shot) + by + LAB_SHOTS.length) % LAB_SHOTS.length]),
    });
  });
  const [listen] = useState(() => (e: KeyboardEvent) => keys.current(e));
  useEffect(() => {
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, [listen]);
  useEffect(() => { document.title = `${shot.name} · IDE da Sinuquinha`; }, [shot]);

  return (
    <div className="grid h-screen grid-cols-[68px_272px_minmax(0,1fr)_340px] grid-rows-[48px_minmax(0,1fr)_30px] max-[1600px]:grid-cols-[68px_216px_minmax(0,1fr)_300px]">
      <TopBar shot={shot.name} state={state} broken={!!lab.error} send={lab.send} />
      <nav aria-label="Ferramentas" className="flex flex-col items-center border-r border-line bg-panel py-2">
        <button type="button" aria-current className="flex h-[54px] w-[62px] flex-col items-center justify-center gap-1 rounded-md bg-raised text-xs"><Target size={20} />Tacadas</button>
      </nav>
      <ShotList shot={shot} onPick={show} />
      <main className="grid min-h-0 grid-rows-[44px_minmax(0,1fr)_minmax(214px,27%)]">
        <div className="flex items-center gap-5 border-b border-line bg-panel px-2.5 text-[13px] text-muted">
          <span className={clsx('flex items-center gap-5 pl-1', view !== 'top' && 'invisible')}>
            <span className="flex items-center gap-2"><i className="w-8 border-t-[3px] border-[#f7f4ea]" />Branca</span>
            <span className="flex items-center gap-2"><i className="w-8 border-t-[3px] border-[#ffc857]" />{shot.balls.length > 4 ? 'Bolas que caem' : 'Outra bola'}</span>
          </span>
          <span role="group" aria-label="Vista" className="ml-auto flex gap-1 rounded-lg border border-line bg-ground p-0.5 text-sm">
            <Choice on={view === 'top'} disabled={!state} onClick={() => lab.send({ cmd: 'view', value: 'top' })}>Vista de cima</Choice>
            <Choice on={view === 'aim'} disabled={!state} onClick={() => lab.send({ cmd: 'view', value: 'aim' })}>Vista de mira</Choice>
          </span>
          <button type="button" title="F" onClick={fullscreen} className={clsx(barButton, 'text-sm')}><Maximize size={16} />Tela cheia</button>
        </div>
        <div ref={stage} className={clsx('relative min-h-0 border-2 bg-stage', lab.error ? 'border-bad' : running && !state?.paused ? 'border-play' : 'border-line')}>
          {/* key: a new iframe for each shot, or each one would be a step in the browser's Back */}
          <iframe key={src} ref={frame} src={src} onLoad={(e) => e.currentTarget.contentDocument?.addEventListener('keydown', listen)} title="Mesa" className="size-full" />
          {!state && !lab.error && <p className="absolute inset-0 grid place-items-center bg-stage text-muted">Carregando a mesa…</p>}
          {lab.error && <p role="alert" className="absolute inset-x-4 bottom-4 rounded-md border border-bad bg-panel p-3 text-bad">Erro na mesa: <span className="font-mono text-[13px] text-text">{lab.error}</span></p>}
        </div>
        <Timeline shot={shot} played={played} t={state?.t ?? -1} send={lab.send} />
      </main>
      <Inspector shot={shot} played={played} />
      <footer className="col-span-full flex items-center justify-between border-t border-line bg-panel px-3 font-mono text-xs text-muted">
        <span>src/shared/data/</span>
        {state && <span className="tabular-nums">{state.fps} fps</span>}
      </footer>
    </div>
  );
}
