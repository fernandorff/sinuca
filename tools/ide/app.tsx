// The IDE's shell, and its first tool, "Tacadas": top bar, list of shots, the table in an iframe with the timeline under it, inspector and status bar.
import { clsx } from 'clsx';
import { ArrowRight, Crosshair, Maximize, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { compareAll, groupsOf } from '../lab/compare.ts';
import { changesOf, type DataAnswer } from '../lab/data.ts';
import { playShot } from '../lab/play.ts';
import type { LabCommand, LabState } from '../lab/protocol.ts';
import { labShots } from '../lab/shots.ts';
import { onKey } from './ide-keys.ts';
import { Inspector } from './inspector.tsx';
import { Interface } from './interface.tsx';
import { Choice, barButton } from './parts.tsx';
import { ShotList } from './shot-list.tsx';
import { Timeline } from './timeline.tsx';
import { Tools } from './tools.tsx';
import { TopBar } from './top-bar.tsx';
import { errorText } from './numbers.ts';
import { useData } from './use-data.ts';
import { useLab } from './use-lab.ts';

// the shot lives in the address: a reload stays in place, and an agent can point him to one
const asked = new URLSearchParams(location.search);
let first = asked.get('shot') ?? '';
// &t=8.31 opens paused at that moment, for the picture an agent takes
const AT = asked.get('t');
// n makes every address another, so that the table always loads again. keep: a number changed and the shot is the same, so it goes
// on paused or stopped; in "Eu jogo", from where he was
let n = 0;
function page(id: string, play: boolean, state: LabState | null, keep: boolean) {
  const at = play ? `&mode=play${keep ? '&keep=1' : ''}` : keep && state && (state.running ? state.paused && `&t=${state.t}` : '&run=0');
  return `/tools/lab/?shot=${id}&view=${state?.view ?? 'top'}&speed=${state?.speed ?? 1}&n=${++n}${at || ''}`;
}

export function App() {
  const [tool, setTool] = useState(asked.has('show') ? 'interface' : 'shots');
  if (tool === 'interface') return <Interface onTool={() => { history.replaceState(null, '', first ? `?shot=${first}` : location.pathname); setTool('shots'); }} />;
  return <Shots onTool={() => setTool('interface')} />;
}

function Shots({ onTool }: { onTool: () => void }) {
  const { answer, rev, lost } = useData();
  if (!answer) return <p className="grid h-screen place-items-center text-muted">{lost ? <span role="alert" className="text-bad">Os números do jogo não vieram: <span className="font-mono text-text">{lost}</span></span> : 'Lendo os números do jogo…'}</p>;
  return <Lab onTool={onTool} answer={answer} rev={rev} lost={lost} />;
}

function Lab({ onTool, answer, rev, lost }: { onTool: () => void; answer: DataAnswer; rev: number; lost: string }) {
  const { now, published, errors } = answer;
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const lab = useLab(frame);
  const shots = useMemo(() => labShots(now.tables), [now]);
  const [id, setId] = useState(() => (shots.some((s) => s.id === first) ? first : 'one-rail'));
  const [play, setPlay] = useState(asked.get('mode') === 'play');
  const [src, setSrc] = useState(() => page(id, play, null, false) + (AT ? `&t=${Number(AT) || 0}` : ''));
  const test = shots.find((s) => s.id === id)!;
  // while the next shot loads, the state is still of the last one
  const state = lab.state && (lab.state.shot === id && lab.state.play === play ? lab.state : { ...lab.state, play, aiming: play, badCue: false, running: !play, paused: false, t: -1 });
  const aiming = play && state?.aiming !== false;
  // the shot of the panels: the test one, or the one he took
  const shot = useMemo(() => (play && !aiming && lab.mine ? { ...test, ...lab.mine } : test), [play, aiming, lab.mine, test]);
  const played = useMemo(() => playShot(shot, now), [shot, now]);
  const changes = useMemo(() => (published ? changesOf(published, now) : []), [now, published]);
  const marks = useMemo(() => (published && changes.length ? compareAll(now, published) : null), [now, published, changes]);
  const was = useMemo(() => (published && changes.length ? playShot(shot === test ? labShots(published.tables).find((s) => s.id === id)! : shot, published) : null), [published, changes, id, shot, test]);
  const groups = groupsOf(shots, marks);
  // his shot is over, and rests on its last picture
  const ended = play && !aiming && !!state?.paused && state.t >= played.duration;
  const view = state?.view ?? 'top';
  const running = !!state?.running;

  const open = (next: string, mode: boolean) => {
    lab.clearError();
    setId(next);
    setPlay(mode);
    setSrc(page(next, mode, state, false));
    first = next;
    history.replaceState(null, '', `?shot=${next}${mode ? '&mode=play' : ''}`);
  };
  const show = (next: string) => {
    if (next !== id) open(next, play);
  };
  // in "Eu jogo" the keys of the game need the focus on the table
  const toTable = () => frame.current?.contentWindow?.focus();
  const send = (m: LabCommand) => {
    lab.send(m);
    if (play) toTable();
  };
  // a number is another: the table comes again, with every module of the game reading the new one
  const loaded = useRef(rev);
  useEffect(() => {
    if (loaded.current === rev) return;
    loaded.current = rev;
    lab.clearError();
    setSrc(page(id, play, state, true));
  });
  // the browser may refuse full screen without a click
  const fullscreen = () => void (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen())?.catch(() => {});

  // one listener for the shell and one for the table's page, always calling the latest actions
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => onKey(e, {
      playOrStop: () => send({ cmd: running ? 'stop' : 'play' }),
      // with the focus on a panel, Espaço shoots too
      pause: () => send({ cmd: aiming ? 'play' : 'toggle' }),
      fullscreen,
      step: (by) => send({ cmd: 'step', by }),
      move: (by) => {
        const order = groups.flatMap((g) => g.shots);
        show(order[(order.indexOf(test) + by + order.length) % order.length].id);
      },
    }, aiming && e.view !== window);
  });
  const [listen] = useState(() => (e: KeyboardEvent) => keys.current(e));
  useEffect(() => {
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, [listen]);
  useEffect(() => { document.title = `${test.name} · IDE da Sinuquinha`; }, [test]);

  return (
    <div className="grid h-screen grid-cols-[68px_272px_minmax(0,1fr)_340px] grid-rows-[48px_minmax(0,1fr)_30px] max-[1600px]:grid-cols-[68px_240px_minmax(0,1fr)_300px]">
      <TopBar shot={play ? 'Sua tacada' : test.name} state={state} broken={!!lab.error} play={play} ended={ended} onPlay={(mode) => mode !== play && open(id, mode)} send={send} />
      <Tools tool="shots" onTool={onTool} />
      <ShotList shot={test} play={play} groups={groups} marks={marks} onPick={show} />
      <main className="grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[44px_minmax(0,1fr)_minmax(214px,27%)]">
        <div className="flex items-center gap-5 border-b border-line bg-panel px-2.5 text-[13px] whitespace-nowrap text-muted">
          <span className={clsx('flex items-center gap-5 pl-1 max-[1600px]:gap-3 max-[1600px]:[&_i]:w-5', (view !== 'top' || aiming) && 'invisible')}>
            <span className="flex items-center gap-2"><i className="w-8 border-t-[3px] border-[#f7f4ea]" />Branca</span>
            {shot.balls.length > 1 && <span className="flex items-center gap-2"><i className="w-8 border-t-[3px] border-[#ffc857]" />{shot.balls.length > 4 ? 'Bolas que caem' : 'Outra bola'}</span>}
            <span className="flex items-center gap-2 max-[1600px]:hidden"><i className="w-8 border-t-[3px] border-text opacity-45" />Ainda vai passar</span>
            {was && <span className="flex items-center gap-2"><i className="w-8 border-t-[3px] border-dotted border-text" />{shot.balls.length > 1 && <i className="w-8 border-t-[3px] border-dotted border-[#ffc857]" />}Jogo publicado</span>}
          </span>
          <span role="group" aria-label="Vista" className="ml-auto flex gap-1 rounded-lg border border-line bg-ground p-0.5 text-sm">
            <Choice on={view === 'top'} disabled={!state} onClick={() => send({ cmd: 'view', value: 'top' })}>Vista de cima</Choice>
            <Choice on={view === 'aim'} disabled={!state} onClick={() => send({ cmd: 'view', value: 'aim' })}>Vista de mira</Choice>
          </span>
          <button type="button" title="F" onClick={fullscreen} className={clsx(barButton, 'text-sm')}><Maximize size={16} />Tela cheia</button>
        </div>
        <div ref={stage} className={clsx('relative min-h-0 border-2 bg-stage', lab.error ? 'border-bad' : running && !state?.paused ? 'border-play' : 'border-line')}>
          {/* key: a new iframe for each shot, or each one would be a step in the browser's Back */}
          <iframe key={src} ref={frame} src={src} onLoad={(e) => { e.currentTarget.contentDocument?.addEventListener('keydown', listen); if (play) toTable(); }} title="Mesa" className="size-full" />
          {!state && !lab.error && <p className="absolute inset-0 grid place-items-center bg-stage text-muted">Carregando a mesa…</p>}
          {lab.error && <p role="alert" className="absolute inset-x-4 bottom-4 rounded-md border border-bad bg-panel p-3 text-bad">Erro na mesa: <span className="font-mono text-[13px] text-text">{lab.error}</span></p>}
        </div>
        {aiming ? (
          <section aria-label="A sua tacada" className="border-t border-line bg-panel px-3.5">
            <p className={clsx('flex h-[50px] items-center text-[19px] font-semibold', state?.badCue && 'text-bad')}>{state?.badCue ? 'A branca não pode ficar aí. Arraste para um lugar livre.' : 'Mire na mesa, escolha a força e o efeito e aperte Tacar (ou Espaço).'}</p>
            {!state?.badCue && <p className="max-w-[80ch] text-muted">Arraste a branca para mudar de lugar. As setas ajustam a mira de pouquinho. Depois da tacada, o resultado e cada batida aparecem aqui.</p>}
          </section>
        ) : (
          <Timeline shot={shot} played={played} was={was} changes={changes} t={state?.t ?? -1} send={send}>
            {play && (
              <span className="flex shrink-0 gap-1.5 pl-4 text-sm font-normal">
                <button type="button" title="As mesmas bolas e a mesma mira" onClick={() => send({ cmd: 'stop' })} className={clsx(barButton, ended ? 'bg-play font-semibold !text-on-play enabled:hover:!bg-play' : 'inset-ring inset-ring-line')}><Crosshair size={16} className="max-[1600px]:hidden" />Mirar de novo</button>
                <button type="button" title="Com as bolas onde elas pararam" onClick={() => send({ cmd: 'follow' })} className={clsx(barButton, 'inset-ring inset-ring-line')}><ArrowRight size={16} className="max-[1600px]:hidden" />Seguir daqui</button>
                <button type="button" title="A mesa como no começo" onClick={() => open(id, true)} className={clsx(barButton, 'inset-ring inset-ring-line')}><RotateCcw size={16} className="max-[1600px]:hidden" />Arrumar a mesa</button>
              </span>
            )}
          </Timeline>
        )}
      </main>
      <Inspector shot={shot} played={played} was={was} play={play} aiming={aiming} answer={answer} changes={changes} />
      <footer className="col-span-full flex items-center gap-6 border-t border-line bg-panel px-3 text-xs text-muted">
        <span className="shrink-0 font-mono">{changes.length ? [...new Set(changes.map((c) => `src/shared/data/${c.file}.json`))].join('  ') : 'src/shared/data/'}</span>
        <span role="status" className="min-w-0 flex-1 truncate text-bad">
          {lost ? 'A IDE perdeu o servidor. Rode npm run ide de novo.' : Object.entries(errors).map(([file, wrong]) => `${file}.json com erro, ${file === 'history' ? 'vale o último histórico bom' : 'valem os últimos números bons'}: ${errorText(file, wrong)}`).join(' · ')}
          {!published && !lost && 'Sem os números publicados (origin/main): não há com o que comparar.'}
        </span>
        {state && <span className="font-mono tabular-nums">{state.fps} fps</span>}
      </footer>
    </div>
  );
}
