// Each piece alone, in all its states side by side, with the classes and the data the game gives it. data-force holds a press still.
import { el } from '../../src/client/ui.ts';
import { ICONS, type Icon } from '../../src/client/ui3d/icons.ts';
import type { PieceId } from '../../src/client/ui3d/pieces.ts';
import { MODES, type Mode } from '../../src/shared/rules/index.ts';

type State = [name: string, el: HTMLElement];
const HOVER = '-0.28';
const FOCUS = 'outline: 3px solid var(--chalk); outline-offset: 3px';
const ui = (id: PieceId, props: Record<string, unknown>, ...children: Parameters<typeof el>[2][]) => el('div', { 'data-ui': id, ...props }, ...children);
const key = (text: string, props: Record<string, unknown> = {}) => el('button', { type: 'button', ...props }, text);
const icon = (name: string, size = 22) => el('i', { class: 'icon', 'data-ui': 'icon', 'data-icon': name, style: `width: ${size}px; height: ${size}px` });
const power = (v: number) => {
  const e = ui('power', { class: 'ctl-power', 'aria-valuenow': v, style: 'height: 260px' });
  e.innerHTML = `<div class="ctl-track" data-track></div><span>Força<b>${v}%</b></span>`;
  return e;
};
const spin = (x: number, y: number) => ui('spin', { class: 'ctl-spin' }, el('div', { class: 'ctl-spin-dot', style: `left: ${x}%; top: ${y}%` }));
const select = (props = {}) => el('select', { 'data-ui': 'select', ...props }, el('option', {}, 'Jazz de bar'), el('option', {}, 'Bossa'), el('option', {}, 'Sem música'));
const seat = (cls: string, name: string, lamp = 'on') => ui('seat', { class: `seat ${cls}` }, el('span', { class: `dot ${lamp}`, 'data-ui': 'lamp' }), el('b', {}, name));
const token = (text: string, name: string, props = {}) => el('button', { type: 'button', 'data-ui': 'token', ...props }, icon(name, 26), text);
const pocket = (turn: number, props = {}) => el('button', { type: 'button', 'data-ui': 'pocket', style: 'width: 34px; min-height: 34px; padding: 0', ...props }, el('i', { class: 'icon', 'data-ui': 'icon', 'data-icon': 'arrow', 'data-turn': turn, style: 'width: 17px; height: 17px' }));
const balls = (mode: Mode, ids: number[]) => ids.map((id) => el('span', { class: 'mini', 'data-ui': 'ball', 'data-ball': `${mode}:${id}` }));
const ICON_NAME: Record<Icon, string> = { sound: 'Som', muted: 'Sem som', play: 'Vídeo', skip: 'Pular', clock: 'Tempo', giant: 'Caçapa gigante', bomb: 'Bola explosiva', ice: 'Mesa de gelo', double: 'Pontos em dobro', bolt: 'Poderes', arrow: 'Seta da caçapa', down: 'Abrir a lista', copy: 'Copiar link', trophy: 'Vencedor' };
const board = 'padding: 34px 36px; width: 330px; display: grid; gap: 12px';

export const SPECIMENS: Record<PieceId, () => State[]> = {
  key: () => [
    ['Normal', key('Jogadas')], ['Mouse em cima', key('Jogadas', { 'data-force': HOVER })], ['Apertada', key('Jogadas', { 'data-force': '1' })],
    ['Foco do teclado', key('Jogadas', { style: FOCUS })], ['Ligada', key('Jogadas', { 'aria-pressed': 'true' })], ['Desligada', key('Jogadas', { disabled: true })],
    ['Principal', key('Tacar', { class: 'primary' })], ['Principal apertada', key('Tacar', { class: 'primary', 'data-force': '1' })], ['Principal desligada', key('Tacar', { class: 'primary', disabled: true })],
  ],
  select: () => [['Normal', select()], ['Mouse em cima', select({ 'data-force': HOVER })], ['Apertada', select({ 'data-force': '1' })], ['Foco do teclado', select({ style: FOCUS })]],
  slider: () => [0, 40, 100].map((v) => [`${v}%`, el('input', { type: 'range', 'data-ui': 'slider', min: 0, max: 100, value: String(v), 'aria-label': 'Volume', style: 'width: 150px' })]),
  field: () => ['', 'Bia'].map((v) => [v ? 'Preenchido' : 'Vazio', el('input', { 'data-ui': 'field', placeholder: 'Seu apelido', value: v, 'aria-label': 'Apelido', style: 'padding: 12px 14px; width: 240px' })]),
  rail: () => [['Com teclas', ui('rail', { class: 'tool-group' }, el('span', { class: 'tool-title' }, 'Ajuda'), key('Regras'), key('Controles'))]],
  plaque: () => ([[null, 'De quem é a vez', 'Sua vez.'], ['rubi', 'Expulsar', 'Votação para expulsar Caio: 1 de 2 votos.'], ['azul', 'Deixar entrar', 'Duda pediu para entrar.'], ['mogno', 'Vencedor', 'Bia · 64']] as const).map(([tone, name, text]) => [name, ui('plaque', { class: 'status', 'data-tone': tone }, text)]),
  board: () => [['Janela', ui('board', { style: board }, el('h2', { 'data-ui': 'letters' }, 'Bia venceu!'), 'O texto fica sobre o feltro.', key('Revanche', { class: 'primary' }))]],
  slate: () => [['Jogadas', ui('slate', { style: 'padding: 14px 16px; width: 270px; line-height: 1.6' }, 'Bia encaçapou uma bola e continua na mesa.')]],
  card: () => (['feltro', 'azul', 'vinho', 'roxo'] as const).map((tone) => [tone[0].toUpperCase() + tone.slice(1), ui('card', { 'data-tone': tone, style: 'width: 240px; height: 150px; padding: 24px' }, el('b', {}, 'Nome do modo'))]),
  screen: () => [['Moldura', ui('screen', { style: 'width: 252px; height: 142px; background: #000; margin: 14px' })]],
  seat: () => [['Esperando a vez', seat('team-0', 'Caio')], ['Na vez', seat('team-0 turn', 'Bia')], ['Outro time', seat('team-1', 'Duda')], ['Caiu a conexão', seat('team-1', 'Léo', 'off')], ['Vazio', ui('seat', { class: 'seat empty team-0' }, key('Sentar aqui'))]],
  score: () => [0, 14, 147].map((n) => [`${n} pontos`, el('span', { class: 'score', 'data-ui': 'score' }, String(n))]),
  lamp: () => [['Conectado', el('span', { class: 'dot on', 'data-ui': 'lamp' })], ['Caiu', el('span', { class: 'dot off', 'data-ui': 'lamp' })]],
  rack: () => [['Em pé', ui('rack', { style: 'display: grid; gap: 3px; padding: 8px; --ball: 27px' }, ...balls('eightball', [1, 3, 11]))], ['Deitada', ui('rack', { style: 'display: flex; gap: 3px; padding: 8px; --ball: 27px' }, ...balls('snooker', [1, 2, 3, 20, 21]))]],
  ball: () => ([['eightball', [0, 1, 8, 9, 15]], ['sinuca', [1, 2, 3, 4, 5, 6, 7]], ['matamata', [1, 5]]] as [Mode, number[]][]).map(([mode, ids]) => [MODES[mode].label, el('div', { style: 'display: flex; gap: 8px; --ball: 40px' }, ...balls(mode, ids))]),
  clock: () => [['Com tempo', ui('clock', { class: 'turn-clock' }, '24 s')], ['Acabando', ui('clock', { class: 'turn-clock low' }, '4 s')]],
  power: () => [0, 50, 100].map((v) => [`${v}%`, power(v)]),
  spin: () => [['No meio', spin(50, 50)], ['Seguida', spin(50, 22)], ['Puxada', spin(50, 78)], ['De lado', spin(78, 50)]],
  token: () => [['Normal', token('Caçapa gigante ×1', 'giant')], ['Na próxima tacada', token('Bola explosiva ×1', 'bomb', { class: 'on' })], ['Apertada', token('Mesa de gelo ×1', 'ice', { 'data-force': '1' })], ['Fora da vez', token('Pontos em dobro ×2', 'double', { disabled: true })]],
  pocket: () => [['Normal', pocket(-45)], ['Cantada', pocket(0, { class: 'on' })], ['Apertada', pocket(45, { 'data-force': '1' })]],
  icon: () => (Object.keys(ICONS) as Icon[]).map((name) => [ICON_NAME[name], icon(name, 56)]),
  setup: () => (Object.keys(MODES) as Mode[]).map((mode) => [MODES[mode].label, el('span', { 'data-ui': 'setup', 'data-mode': mode, style: 'width: 270px; height: 110px; display: block' })]),
  letters: () => [['Título', el('h1', { 'data-ui': 'letters', style: 'font-size: 3.6rem' }, 'Sinuquinha')], ['Janela', el('h2', { 'data-ui': 'letters', style: 'font-size: 1.8rem' }, 'Votar para expulsar')]],
  banner: () => ([['marfim', 'Sua vez!'], ['latao', 'Na caçapa!'], ['rubi', 'Falta!']] as const).map(([tone, text]) => [text, ui('banner', { class: 'banner', 'data-tone': tone, 'data-force': '0' }, text)]),
};

export function showPiece(root: HTMLElement, id: PieceId) {
  // the lobby's way of drawing: the page may be taller than the window
  document.body.className = 'in-lobby pieces';
  root.replaceChildren(...SPECIMENS[id]().map(([name, e]) => el('figure', {}, el('div', {}, e), el('figcaption', {}, name))));
}
