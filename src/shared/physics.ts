// Física 2D determinística: só + - * / e Math.sqrt, passo fixo.
// Seno, cosseno, atan2 e hypot ficam fora daqui: não arredondam igual em todos os navegadores.
import { POOL, type BallPos, type Table } from './table.ts';
import modes from './data/modes.json' with { type: 'json' };
import physicsFile from './data/physics.json' with { type: 'json' };

// poderes do modo Snooker com poderes (decisão do Fernando, 17/10/2026); cada um vale para uma tacada
export type Item = 'giant' | 'bomb' | 'ice' | 'double';
export const ITEMS: Item[] = ['giant', 'bomb', 'ice', 'double'];
export const ITEM_NAME: Record<Item, string> = { giant: 'Caçapa gigante', bomb: 'Bola explosiva', ice: 'Mesa de gelo', double: 'Pontos em dobro' };
// call: caçapa cantada (0 a 5) para a última bola do mata-mata; não muda a física
export type Shot = { dx: number; dy: number; power: number; spinX: number; spinY: number; item?: Item; call?: number };
export type SimEvent =
  | { step: number; kind: 'hit'; a: number; b: number; v?: number }
  | { step: number; kind: 'cushion'; ball: number; v?: number }
  | { step: number; kind: 'pocket'; ball: number; pocket: number };
// os números que se ajustam: slideFriction e rollFriction (bola no pano, deslizando e rolando), ballReturn e
// cushionReturn (quanto da velocidade volta), ballFriction (limita o desvio, throw, da bola acertada a uns 3°),
// cushionSpin (efeito na saída da tabela), maxSpeed (m/s na força 100%), followDraw e sideSpin (o ponto de efeito
// vira giro) e sideFade (quanto do efeito lateral sobra a cada passo). Gravidade, passo e frações da bola maciça
// são fatos e ficam no código
export type Physics = typeof physicsFile;
export const PHYSICS: Physics = physicsFile;
export type Powers = typeof modes.powers;
// w = velocidade do ponto de contato se a bola rolasse (ω×R); side = efeito lateral
export type Body = BallPos & { vx: number; vy: number; wx: number; wy: number; side: number };

const G = 9.81;
const DT = 1 / 240;
const REST = 0.005;
const MAX_STEPS = 240 * 20;

const round = (n: number) => Math.round(n * 1e6) / 1e6;
const round2 = (n: number) => Math.round(n * 100) / 100;
const len = (x: number, y: number) => Math.sqrt(x * x + y * y);

export function simulate(
  start: BallPos[],
  shot: Shot,
  onStep?: (bodies: Body[], step: number) => void,
  table: Table = POOL,
  physics: Physics = PHYSICS,
  powers: Powers = modes.powers,
): { final: BallPos[]; events: SimEvent[]; frames: BallPos[][]; steps: number } {
  table = tableFor(table, shot.item, powers);
  const ice = table.friction ?? 1;
  let exploded = false;
  const bodies: Body[] = start.map((b) => ({ ...b, vx: 0, vy: 0, wx: 0, wy: 0, side: 0 }));
  const events: SimEvent[] = [];
  const frames: BallPos[][] = [];
  const snap = () => bodies.map(({ id, x, y, pocketed }) => ({ id, x, y, pocketed }));

  const cue = bodies.find((b) => b.id === 0 && !b.pocketed);
  if (cue) {
    const speed = shot.power * physics.maxSpeed;
    cue.vx = shot.dx * speed;
    cue.vy = shot.dy * speed;
    cue.wx = shot.dx * speed * shot.spinY * physics.followDraw;
    cue.wy = shot.dy * speed * shot.spinY * physics.followDraw;
    cue.side = shot.spinX * speed * physics.sideSpin;
  }

  let step = 0;
  frames.push(snap());
  while (step < MAX_STEPS) {
    step++;
    let moving = false;
    for (const b of bodies) {
      if (b.pocketed) continue;
      friction(b, ice, physics);
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      if (b.vx || b.vy || b.wx || b.wy) moving = true;
    }
    collideBalls(bodies, step, events, table.R, physics);
    if (shot.item === 'bomb' && !exploded) {
      const hit = events.find((e) => e.kind === 'hit' && e.step === step && (e.a === 0 || e.b === 0));
      if (hit?.kind === 'hit') {
        exploded = true;
        explode(bodies, hit.a === 0 ? hit.b : hit.a, powers);
      }
    }
    for (const b of bodies) if (!b.pocketed) cushionsAndPockets(b, step, events, table, physics);
    onStep?.(bodies, step);
    if (step % 4 === 0) frames.push(snap());
    if (!moving) break;
  }

  const final = bodies.map(({ id, x, y, pocketed }) => ({ id, x: round(x), y: round(y), pocketed }));
  frames.push(final);
  return { final, events, frames, steps: step };
}

// mesa: a mesa onde a tacada acontece, com o poder aplicado (caçapas dobradas ou atrito menor)
export function tableFor(table: Table, item?: Item, powers: Powers = modes.powers): Table {
  if (item === 'giant') return { ...table, pockets: table.pockets.map((p) => ({ ...p, r: p.r * powers.giantPocket })) };
  if (item === 'ice') return { ...table, friction: powers.iceFriction };
  return table;
}

// bola explosiva: a bola que a branca acertou empurra as que estão em volta, mais forte quanto mais perto
function explode(bodies: Body[], id: number, { bombRadius, bombSpeed }: Powers) {
  const c = bodies.find((b) => b.id === id);
  if (!c) return;
  for (const b of bodies) {
    if (b === c || b.pocketed) continue;
    const dx = b.x - c.x;
    const dy = b.y - c.y;
    const d = len(dx, dy);
    if (d === 0 || d > bombRadius) continue;
    const k = (bombSpeed * (1 - d / bombRadius)) / d;
    b.vx += dx * k;
    b.vy += dy * k;
  }
}

function friction(b: Body, f: number, physics: Physics) {
  const muS = physics.slideFriction * f;
  const muR = physics.rollFriction * f;
  const sx = b.vx - b.wx;
  const sy = b.vy - b.wy;
  const slip = len(sx, sy);
  if (slip > 3.5 * muS * G * DT) {
    // deslizando: o atrito freia a bola e transforma a diferença em giro
    const k = (muS * G * DT) / slip;
    b.vx -= sx * k;
    b.vy -= sy * k;
    b.wx += 2.5 * sx * k;
    b.wy += 2.5 * sy * k;
  } else if (slip > 0) {
    // o deslize terminaria neste passo: passa a rolar (conserva o momento no ponto de contato)
    b.vx = b.wx = (5 * b.vx + 2 * b.wx) / 7;
    b.vy = b.wy = (5 * b.vy + 2 * b.wy) / 7;
  } else {
    const v = len(b.vx, b.vy);
    const dv = muR * G * DT;
    if (v <= dv || v < REST) {
      b.vx = b.vy = b.wx = b.wy = 0;
    } else {
      b.vx -= (b.vx / v) * dv;
      b.vy -= (b.vy / v) * dv;
      b.wx = b.vx;
      b.wy = b.vy;
    }
  }
  if (len(b.vx, b.vy) < REST && len(b.wx, b.wy) < REST) b.vx = b.vy = b.wx = b.wy = 0;
  b.side *= physics.sideFade;
}

function collideBalls(bodies: Body[], step: number, events: SimEvent[], R: number, physics: Physics) {
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    if (a.pocketed) continue;
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j];
      if (b.pocketed) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const d = len(dx, dy);
      if (d >= 2 * R || d === 0) continue;
      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      if (rvx * dx + rvy * dy < 0) {
        // numa tacada forte a bola anda quase um raio por passo: o choque é achado já com as bolas sobrepostas.
        // Volta as duas ao instante em que se tocaram (|d − v·t| = 2R), senão a bola acertada sai torta
        const A = rvx * rvx + rvy * rvy;
        const Bh = dx * rvx + dy * rvy;
        const t = (Bh + Math.sqrt(Bh * Bh - A * (dx * dx + dy * dy - 4 * R * R))) / A;
        a.x -= a.vx * t;
        a.y -= a.vy * t;
        b.x -= b.vx * t;
        b.y -= b.vy * t;
        dx = b.x - a.x;
        dy = b.y - a.y;
        const dc = len(dx, dy);
        const nx = dx / dc;
        const ny = dy / dc;
        const approach = rvx * nx + rvy * ny;
        // massas iguais: troca a componente normal; o giro (w) não muda, por isso existe puxada e seguida
        const k = ((1 + physics.ballReturn) / 2) * Math.min(0, approach);
        a.vx += k * nx;
        a.vy += k * ny;
        b.vx -= k * nx;
        b.vy -= k * ny;
        // throw: o ponto de contato da branca escorrega de lado na outra bola (pelo corte e pelo efeito lateral)
        // e o atrito arrasta a bola acertada junto. Efeito à direita gira o ponto da frente para a esquerda.
        // t = esquerda da normal; 1/7 é a massa efetiva (duas bolas, andando e girando); limite = atrito × impulso
        const tx = ny;
        const ty = -nx;
        const slip = -(rvx * tx + rvy * ty) + a.side + b.side;
        const cap = -physics.ballFriction * k;
        const jt = Math.max(-cap, Math.min(cap, slip / 7));
        b.vx += jt * tx;
        b.vy += jt * ty;
        a.vx -= jt * tx;
        a.vy -= jt * ty;
        a.side -= 2.5 * jt;
        b.side -= 2.5 * jt;
        // o resto do passo já com as velocidades novas
        a.x += a.vx * t;
        a.y += a.vy * t;
        b.x += b.vx * t;
        b.y += b.vy * t;
        // v = velocidade do impacto (para o volume do som); arredondada, não entra nas regras
        events.push({ step, kind: 'hit', a: a.id, b: b.id, v: round2(-approach) });
        continue;
      }
      const nx = dx / d;
      const ny = dy / d;
      const push = (2 * R - d) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
    }
  }
}

function cushionsAndPockets(b: Body, step: number, events: SimEvent[], table: Table, physics: Physics) {
  const { L, W, R, pockets } = table;
  for (let p = 0; p < pockets.length; p++) {
    const pk = pockets[p];
    if (len(b.x - pk.x, b.y - pk.y) < pk.r) return pocket(b, p, step, events);
  }
  const inMouth = pockets.some((pk) => len(b.x - pk.x, b.y - pk.y) < pk.r + R);
  if (inMouth) {
    // na boca da caçapa não há tabela; se o centro sair da mesa, a bola caiu na caçapa mais próxima
    if (b.x < 0 || b.x > L || b.y < 0 || b.y > W) pocket(b, nearestPocket(b, pockets), step, events);
    return;
  }
  if (b.x < R) cushion(b, 1, 0, R - b.x, step, events, physics);
  else if (b.x > L - R) cushion(b, -1, 0, b.x - (L - R), step, events, physics);
  if (b.y < R) cushion(b, 0, 1, R - b.y, step, events, physics);
  else if (b.y > W - R) cushion(b, 0, -1, b.y - (W - R), step, events, physics);
}

// n = normal apontando para dentro da mesa; depth = quanto a bola passou da tabela
function cushion(b: Body, nx: number, ny: number, depth: number, step: number, events: SimEvent[], physics: Physics) {
  b.x += nx * depth;
  b.y += ny * depth;
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return;
  const v = len(b.vx, b.vy);
  // efeito lateral: empurra a saída da tabela para o lado do efeito, relativo à direção de chegada
  let tx = 0;
  let ty = 0;
  if (v > 0 && b.side !== 0) {
    const rx = b.vy / v;
    const ry = -b.vx / v;
    const along = rx * -ny + ry * nx;
    tx = -ny * along * b.side * physics.cushionSpin;
    ty = nx * along * b.side * physics.cushionSpin;
  }
  b.vx += -(1 + physics.cushionReturn) * vn * nx + tx;
  b.vy += -(1 + physics.cushionReturn) * vn * ny + ty;
  const wn = b.wx * nx + b.wy * ny;
  if (wn < 0) {
    b.wx -= (1 + physics.cushionReturn) * wn * nx;
    b.wy -= (1 + physics.cushionReturn) * wn * ny;
  }
  b.side = 0;
  events.push({ step, kind: 'cushion', ball: b.id, v: round2(-vn) });
}

function nearestPocket(b: Body, pockets: Table['pockets']): number {
  let best = 0;
  let bestD = Infinity;
  pockets.forEach((pk, i) => {
    const d = len(b.x - pk.x, b.y - pk.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

function pocket(b: Body, p: number, step: number, events: SimEvent[]) {
  b.pocketed = true;
  b.vx = b.vy = b.wx = b.wy = b.side = 0;
  events.push({ step, kind: 'pocket', ball: b.id, pocket: p });
}
