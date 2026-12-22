// The whole screens of the game, mounted by its own functions over the made-up tables of rooms.ts.
import { createControls } from '../../src/client/controls.ts';
import { createScene } from '../../src/client/scene.ts';
import type { TrackId } from '../../src/client/music.ts';
import { askName, banner, el, renderHud, renderLobby, screen, setClock, showRules, toast, turnClock, type RoomInfo } from '../../src/client/ui.ts';
import type { Item } from '../../src/shared/physics.ts';
import type { PublicRoom } from '../../src/shared/room.ts';
import { needsCall } from '../../src/shared/rules/index.ts';
import type { ScreenId } from './catalog.ts';
import { YOU, playing, waiting, type You } from './rooms.ts';

const ui = document.querySelector<HTMLElement>('#ui')!;
const canvas = document.querySelector<HTMLCanvasElement>('#c')!;
const button = (text: string) => [...document.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent!.includes(text))?.click();

const ROOMS: RoomInfo[] = [
  { id: 'BOLA', mode: 'eightball', players: 2, phase: 'waiting' },
  { id: 'TACO', mode: 'powers', players: 3, phase: 'aiming' },
  { id: 'GIZE', mode: 'matamata', players: 4, phase: 'aiming' },
];

function lobby(rooms: RoomInfo[] | null = ROOMS) {
  document.body.className = 'in-lobby';
  renderLobby(ui, 'Bia', rooms, () => {}, () => void askName(document.body, 'Bia'));
}

type Table = { status?: string; you?: Partial<You>; moving?: boolean; clock?: number; mine?: boolean };
function table(room: PublicRoom, { status = 'Sua vez. Mire, escolha a força e aperte Tacar (ou Espaço).', you = {}, moving = false, clock, mine = true }: Table = {}) {
  document.body.className = 'in-room';
  const hud = el('div', { class: 'hud' });
  const ctl = el('div', { class: 'controls off' });
  const time = turnClock();
  ui.replaceChildren(hud, ctl, time);
  setClock(time, 'Bia', clock ?? null);
  const scene = createScene(canvas, room.mode);
  let music: TrackId = 'jazz';
  let volume = 0.4;
  let muted = false;
  const controls = createControls(canvas, ctl, scene, { onAim() {}, onShoot() {}, onMoveCue() {}, onCall: () => draw() });
  const draw = () => {
    hud.classList.toggle('rolling', moving);
    renderHud(hud, room, { ...YOU, ...you }, true, status, muted, moving, music, volume, act);
  };
  const act: Parameters<typeof renderHud>[9] = {
    sit() {}, start() {}, rematch() {}, rerack() {}, reset() {}, kick() {}, copy() {}, lobby() {}, skip() {}, video() {}, stopVideo() {}, videoMini: () => false, toggleVideo() {}, timer() {}, join() {}, admit() {},
    mute() { muted = !muted; draw(); },
    music(id) { music = id; draw(); },
    musicVolume(v) { volume = v; },
    arm(item: Item) { controls.setItem(item); draw(); },
    armed: () => controls.item,
    call(p) { controls.setCall(p); draw(); },
    called: () => controls.call,
  };
  if (room.game) {
    scene.setBalls(room.game.balls);
    if (mine && room.phase === 'aiming') controls.enable({ ballInHand: room.game.ballInHand, cue: room.game.balls.find((b) => b.id === 0)!, cueValid: () => true, mustCall: needsCall(room) });
    else if (room.phase !== 'over') controls.showAim({ angle: 0.4, power: 0.7, spinX: 0.4, spinY: 0.3 });
  }
  draw();
}

const eight = (patch = {}) => playing('eightball', 2, [1, 3, 11], { groups: ['solids', 'stripes'], ...patch });
const powers = () => playing('powers', 4, [1, 2, 3, 4, 5], { scores: [14, 8, 21, 3], stock: [['giant', 'bomb', 'ice', 'double', 'double'], ['ice'], [], ['bomb']] });

export const SCREENS: Record<ScreenId, () => void> = {
  lobby: () => lobby(),
  'lobby-empty': () => lobby([]),
  name: () => { lobby(); void askName(document.body, 'Bia'); },
  'not-found': () => screen(ui, 'Mesa não encontrada', 'Confira o link ou crie uma mesa nova no lobby.', 'Ir para o lobby', () => {}),
  waiting: () => table(waiting('eightball', 2), { status: 'Esperando os jogadores.' }),
  'my-turn': () => table({ ...eight(), turnLimit: 45 }, { clock: 24 }),
  'their-turn': () => table(eight({ turn: 1 }), { status: 'Vez de Caio.', mine: false }),
  rolling: () => table({ ...eight(), rolling: true }, { status: 'Bia tacou.', moving: true, mine: false }),
  powers: () => table(powers()),
  call: () => table(playing('matamata', 2, [1, 2, 3, 5, 6], { groups: ['red', 'yellow'] })),
  full: () => table({ ...playing('snooker', 8, [1, 2, 3, 4, 5, 6, 7], { scores: [14, 8, 21, 3, 40, 0, 12, 7] }), turnLimit: 30 }, { clock: 4 }),
  log: () => { table(eight()); button('Jogadas'); },
  votes: () => table({ ...eight(), kickVotes: [0, 0, 0, 0, 0, 0, 0, 0].map((_, i) => (i === 1 ? 1 : 0)), joinRequests: [{ id: 1, name: 'Duda', votes: 0 }] }),
  kick: () => { table({ ...waiting('sinuca', 4) }, { status: 'Esperando os jogadores.' }); button('Expulsar'); },
  watching: () => table(eight(), { status: 'Vez de Bia.', you: { seat: null }, mine: false }),
  over: () => table({ ...playing('snooker', 3, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21], { scores: [64, 41, 22], winners: [0] }), phase: 'over' }, { status: '', mine: false }),
  rules: () => { lobby(); showRules('eightball'); },
  controls: () => { table(eight()); showRules('eightball', true); },
  toast: () => { table(eight()); toast('Link copiado. Mande no grupo!'); },
  turn: () => { table(eight()); banner('Sua vez!'); },
  foul: () => { table(eight()); banner('Falta!', 'foul'); },
  pocketed: () => { table(eight()); banner('Na caçapa!', 'good'); },
};
