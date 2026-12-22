// Mira, força, efeito e bola na mão. Toque e mouse pelos Pointer Events.
import type { Item, Shot } from '../shared/physics.ts';
import type { GameScene } from './scene.ts';

export type ControlOpts = {
  ballInHand: 'anywhere' | 'kitchen' | 'd' | null;
  cue: { x: number; y: number };
  cueValid: (p: { x: number; y: number }) => boolean;
  // última bola do mata-mata: falta cantar a caçapa
  mustCall: boolean;
};

export function createControls(
  canvas: HTMLCanvasElement,
  root: HTMLElement,
  scene: GameScene,
  cb: {
    onAim(aim: { angle: number; power: number; spinX: number; spinY: number; item: Item | null }): void;
    onShoot(shot: Shot, cue: { x: number; y: number } | undefined, forced: boolean): void;
    onMoveCue(pos: { x: number; y: number }, valid: boolean): void;
    onCall(): void;
  },
  // de onde a mira começa (a IDE do jogo abre já na tacada de teste)
  start = { angle: 0, power: 0.5, spinX: 0, spinY: 0 },
) {
  let opts: ControlOpts | null = null;
  let { angle, power, spinX, spinY } = start;
  let camMode: 'top' | 'aim' = 'top';
  let placing = false;
  let placed: { x: number; y: number } | null = null;
  let aimTimer = 0;

  root.innerHTML = `
    <div class="console" data-ui="rail">
      <button id="cam" type="button" data-ui="key">Vista de mira</button>
      <button id="move" type="button" data-ui="key" hidden>Mover branca</button>
      <div class="ctl-spin" id="spin" data-ui="spin" aria-label="Efeito na branca"><div class="ctl-spin-dot" id="spin-dot"></div></div>
      <div class="ctl-power" id="power" data-ui="power" role="slider" tabindex="0" aria-label="Força" aria-valuemin="0" aria-valuemax="100">
        <div class="ctl-track" id="track" data-track></div><span>Força<b id="power-pct"></b></span>
      </div>
      <button id="shoot" type="button" class="primary" data-ui="key" disabled title="Tacar (barra de espaço)">Tacar</button>
    </div>`;
  const $ = (id: string) => root.querySelector<HTMLElement>('#' + id)!;
  const powerEl = $('power');
  const track = $('track');
  const pct = $('power-pct');
  const shootBtn = $('shoot') as HTMLButtonElement;
  const spin = $('spin');
  const dot = $('spin-dot');
  const camBtn = $('cam') as HTMLButtonElement;
  const moveBtn = $('move') as HTMLButtonElement;

  const cuePos = () => placed ?? opts?.cue ?? null;
  // o taco recua conforme a força escolhida
  // poder escolhido para esta tacada (Snooker com poderes)
  let item: Item | null = null;
  // caçapa cantada para a última bola do mata-mata
  let call: number | null = null;
  const showCue = () => scene.setCue(!!opts, angle, power * 0.5, { power, spinX, spinY, item });

  // mira, força e efeito vão para os outros no máximo 20 vezes por segundo, sempre com o último ajuste
  function sendAim() {
    showCue();
    if (!opts || aimTimer) return;
    aimTimer = window.setTimeout(() => {
      aimTimer = 0;
      if (opts) cb.onAim({ angle, power, spinX, spinY, item });
    }, 50);
  }
  const placeDot = (x: number, y: number) => {
    dot.style.left = `${50 + x * 40}%`;
    dot.style.top = `${50 - y * 40}%`;
  };

  // mira: na vista de cima, aponta para onde o dedo está; na vista de mira, arrastar para os lados gira
  let dragX: number | null = null;
  let dragCue = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (!opts) return;
    // tocar numa caçapa canta, sem mexer na mira (pedido do Fernando, 22/12/2026)
    const pocket = opts.mustCall && !placing ? scene.pickPocket(e.clientX, e.clientY) : null;
    if (pocket !== null) {
      setCall(pocket);
      cb.onCall();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    dragX = e.clientX;
    // com bola na mão, agarrar a branca (ou perto dela) já arrasta, sem o botão Mover branca
    const p = scene.pickTable(e.clientX, e.clientY);
    const c = cuePos();
    dragCue = !!opts.ballInHand && !!p && !!c && (p.x - c.x) ** 2 + (p.y - c.y) ** 2 < 0.0049;
    pointerAt(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!opts || dragX === null) return;
    if (camMode === 'aim' && !placing && !dragCue) {
      angle += (e.clientX - dragX) * 0.003;
      dragX = e.clientX;
      scene.setCamera('aim', angle);
      sendAim();
    } else pointerAt(e);
  });
  canvas.addEventListener('pointerup', () => {
    dragX = null;
    dragCue = false;
  });

  // tocar de novo na mesma desiste
  function setCall(p: number) {
    if (!opts) return;
    call = call === p ? null : p;
    scene.setCalledPocket(call, opts.mustCall);
  }

  function pointerAt(e: PointerEvent) {
    const p = scene.pickTable(e.clientX, e.clientY);
    if (!p || !opts) return;
    if (placing || dragCue) {
      placed = p;
      cb.onMoveCue(p, opts.cueValid(p));
      showCue();
      return;
    }
    if (camMode !== 'top') return;
    const c = cuePos();
    if (!c || (p.x === c.x && p.y === c.y)) return;
    angle = Math.atan2(p.y - c.y, p.x - c.x);
    sendAim();
  }

  // força: tocar ou arrastar na barra escolhe o nível (mais em baixo, mais forte) e ele fica marcado;
  // o botão Tacar dispara (decisão do Fernando de 17/10/2026)
  function setPower(p: number) {
    power = Math.min(1, Math.max(0.03, p));
    showPower(power);
    sendAim();
  }
  // a barra mostra a sua força ou, na vez dos outros, a de quem está jogando
  function showPower(p: number) {
    pct.textContent = `${Math.round(p * 100)}%`;
    powerEl.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  }
  function powerAt(e: PointerEvent) {
    const r = track.getBoundingClientRect();
    setPower((e.clientY - r.top) / r.height);
  }
  powerEl.addEventListener('pointerdown', (e) => {
    powerEl.setPointerCapture(e.pointerId);
    powerAt(e);
  });
  powerEl.addEventListener('pointermove', (e) => {
    if (powerEl.hasPointerCapture(e.pointerId)) powerAt(e);
  });
  // rodinha do mouse: para baixo aumenta a força, como na barra (pedido do Fernando, 17/10/2026)
  window.addEventListener(
    'wheel',
    (e) => {
      // em cima de um menu ou da lista de jogadas a rodinha rola o texto
      if (!opts || e.deltaY === 0 || (e.target as HTMLElement | null)?.closest('.overlay, .log')) return;
      e.preventDefault();
      setPower(power + (e.deltaY > 0 ? 0.03 : -0.03));
    },
    { passive: false },
  );
  powerEl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') setPower(power + 0.05);
    if (e.key === 'ArrowUp') setPower(power - 0.05);
  });
  setPower(power);

  shootBtn.addEventListener('click', () => shoot(false));
  // forced: o tempo acabou — taca com a mira e a força do momento; branca num lugar proibido fica onde estava
  function shoot(forced: boolean) {
    if (!opts) return;
    let cue = placed ?? undefined;
    if (cue && !opts.cueValid(cue)) {
      if (!forced) return;
      cue = undefined;
    }
    // seno e cosseno só aqui, uma vez: a física recebe a direção pronta
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    const n = Math.sqrt(dx * dx + dy * dy);
    dx /= n;
    dy /= n;
    cb.onShoot({ dx, dy, power, spinX, spinY, ...(item ? { item } : {}), ...(call !== null ? { call } : {}) }, cue, forced);
  }

  // setas giram a mira de pouquinho (Shift: mais rápido) — mira fina no desktop
  window.addEventListener('keydown', (e) => {
    if (!opts || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || (e.target as HTMLElement | null)?.closest('input, textarea')) return;
    e.preventDefault();
    const step = (e.shiftKey ? 0.02 : 0.002) * (e.key === 'ArrowRight' ? 1 : -1);
    angle += step;
    if (camMode === 'aim') scene.setCamera('aim', angle);
    sendAim();
  });

  // barra de espaço taca, como o botão (pedido do Fernando, 17/10/2026); não vale digitando num campo
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat || !opts || document.querySelector('.overlay') || (e.target as HTMLElement | null)?.closest('input, textarea')) return;
    e.preventDefault();
    shootBtn.click();
  });

  // efeito: arrastar o ponto dentro do círculo (para cima = seguida, para baixo = puxada)
  function setSpin(e: PointerEvent) {
    const r = spin.getBoundingClientRect();
    spinTo(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
  }
  function spinTo(x: number, y: number) {
    const d = Math.sqrt(x * x + y * y);
    if (d > 1) {
      x /= d;
      y /= d;
    }
    spinX = Math.abs(x) < 0.08 ? 0 : x;
    spinY = Math.abs(y) < 0.08 ? 0 : y;
    placeDot(spinX, spinY);
    sendAim();
  }
  // WASD movem o ponto de efeito, 10% por toque (pedido do Fernando, 17/10/2026)
  const WASD: Record<string, [number, number]> = { KeyW: [0, 0.1], KeyS: [0, -0.1], KeyA: [-0.1, 0], KeyD: [0.1, 0] };
  window.addEventListener('keydown', (e) => {
    const step = WASD[e.code];
    if (!step || !opts || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest('input, textarea')) return;
    e.preventDefault();
    spinTo(spinX + step[0], spinY + step[1]);
  });
  spin.addEventListener('pointerdown', (e) => {
    spin.setPointerCapture(e.pointerId);
    setSpin(e);
  });
  spin.addEventListener('pointermove', (e) => {
    if (spin.hasPointerCapture(e.pointerId)) setSpin(e);
  });

  camBtn.addEventListener('click', () => {
    camMode = camMode === 'top' ? 'aim' : 'top';
    camBtn.textContent = camMode === 'top' ? 'Vista de mira' : 'Vista de cima';
    scene.setCamera(camMode, angle);
  });
  moveBtn.addEventListener('click', () => {
    placing = !placing;
    moveBtn.classList.toggle('on', placing);
    moveBtn.textContent = placing ? 'Pronto' : 'Mover branca';
  });

  let remoteTarget = 0;
  let remote: { power: number; spinX: number; spinY: number; item: Item | null } = { power: 0, spinX: 0, spinY: 0, item: null };
  let remoteShown: number | null = null;
  let remoteAnimating = false;
  function stepRemote() {
    if (opts || remoteShown === null) {
      remoteAnimating = false;
      return;
    }
    // menor caminho entre os dois ângulos (passar de 359° para 1° sem dar a volta)
    const diff = Math.atan2(Math.sin(remoteTarget - remoteShown), Math.cos(remoteTarget - remoteShown));
    remoteShown += diff * 0.35;
    scene.setCue(true, remoteShown, remote.power * 0.5, remote);
    if (camMode === 'aim') scene.setCamera('aim', remoteShown);
    if (Math.abs(diff) > 0.0005) requestAnimationFrame(stepRemote);
    else remoteAnimating = false;
  }

  return {
    enable(next: ControlOpts | null) {
      if (next) {
        remoteShown = null;
        placeDot(spinX, spinY);
        showPower(power);
      }
      opts = next;
      item = null;
      call = null;
      scene.setCalledPocket(null, !!next?.mustCall);
      placing = false;
      placed = null;
      root.classList.toggle('off', !next);
      shootBtn.disabled = !next; // fica no lugar, apagado: a coluna não muda de tamanho a cada vez
      moveBtn.hidden = !next?.ballInHand;
      moveBtn.classList.remove('on');
      moveBtn.textContent = 'Mover branca';
      showCue();
      scene.setCamera(camMode, angle);
    },
    // espectadores veem a mira de quem está na vez: as posições chegam ~20 por segundo e o taco desliza
    // entre elas a cada quadro, em vez de pular (senão a jogada do outro parece rodar a poucos FPS)
    // e o ponto de efeito e a força de quem joga aparecem ao vivo (pedido do Fernando, 17/10/2026)
    showAim(a: { angle: number; power: number; spinX: number; spinY: number; item?: Item | null }) {
      if (opts) return;
      remoteTarget = a.angle;
      remote = { power: a.power, spinX: a.spinX, spinY: a.spinY, item: a.item ?? null };
      placeDot(a.spinX, a.spinY);
      if (a.power > 0) showPower(a.power);
      if (remoteShown === null) remoteShown = a.angle;
      scene.setCue(true, remoteShown, remote.power * 0.5, remote);
      if (!remoteAnimating) {
        remoteAnimating = true;
        requestAnimationFrame(stepRemote);
      }
    },
    shootNow: () => shoot(true),
    get active() {
      return opts !== null;
    },
    // tocar no poder escolhe; tocar de novo desiste
    setItem(i: Item) {
      if (!opts) return;
      item = item === i ? null : i;
      sendAim();
    },
    get item() {
      return item;
    },
    setCall,
    get call() {
      return call;
    },
    hideRemote() {
      remoteShown = null;
    },
    get camMode() {
      return camMode;
    },
  };
}
