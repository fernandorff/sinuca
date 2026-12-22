// Telas em DOM: apelido, lobby, HUD da mesa e avisos.
import { MAX_SEATS, MODES, winnersOf, type GameState, type Mode, isTeamGame, leftOf, needsCall } from '../shared/rules/index.ts';
import { ballOn } from '../shared/rules/sinuca.ts';
import { target, valueOf } from '../shared/rules/snooker.ts';
import { COLOR_NAME } from '../shared/log.ts';
import { ITEM_NAME, ITEMS, type Item } from '../shared/physics.ts';
import { TIMER_OPTIONS } from '../shared/protocol.ts';
import type { PublicRoom } from '../shared/room.ts';
import { ballLook } from './look.ts';
import { TRACKS, type TrackId } from './music.ts';
import { CONTROLS, RULES } from './rules-text.ts';
import type { Icon } from './ui3d/icons.ts';
import type { Token } from './ui3d/materials.ts';

type Child = Node | string | null | undefined | false;
export function el(tag: string, props: Record<string, any> = {}, ...children: Child[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, String(v));
  }
  // todo botão é uma tecla da interface 3D (ui3d/pieces.ts), a não ser que diga outra peça
  if (tag === 'button') e.dataset.ui ??= 'key';
  for (const c of children) if (c) e.append(c);
  return e;
}
const icon = (name: Icon, turn = 0) => el('i', { class: 'icon', 'data-ui': 'icon', 'data-icon': name, 'data-turn': turn || null, 'aria-hidden': 'true' });

export function askName(root: HTMLElement, current: string): Promise<string> {
  return new Promise((resolve) => {
    const input = el('input', { id: 'name', 'data-ui': 'field', maxlength: 20, placeholder: 'Seu apelido', value: current, autocomplete: 'nickname' }) as HTMLInputElement;
    const form = el(
      'form',
      { class: 'panel', 'data-ui': 'board', onsubmit: (e: Event) => {
        e.preventDefault();
        const name = input.value.replace(/[<>]/g, '').trim();
        if (!name) return input.focus();
        overlay.remove();
        resolve(name);
      } },
      el('h1', { 'data-ui': 'letters' }, 'Sinuquinha do Pix'),
      el('label', { for: 'name' }, 'Como seus amigos te chamam?'),
      input,
      el('button', { type: 'submit', class: 'primary' }, 'Continuar'),
    );
    const overlay = el('div', { class: 'overlay' }, form);
    root.append(overlay);
    input.focus();
  });
}

// pergunta na janela do jogo, no lugar das do navegador: devolve o que foi escrito (vazio, sem campo) ou null para desistir
export function ask(title: string, text: string, ok: string, field?: { label: string; placeholder: string }): Promise<string | null> {
  return new Promise((resolve) => {
    const from = document.activeElement as HTMLElement | null;
    const end = (answer: string | null) => {
      overlay.remove();
      window.removeEventListener('keydown', onKey);
      from?.focus();
      resolve(answer);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && end(null);
    const input = field && (el('input', { 'data-ui': 'field', 'aria-label': field.label, placeholder: field.placeholder, autocomplete: 'off' }) as HTMLInputElement);
    const yes = el('button', { type: 'submit', class: 'primary' }, ok);
    const overlay: HTMLElement = el(
      'div',
      { class: 'overlay', onclick: (e: Event) => e.target === overlay && end(null) },
      el(
        'form',
        { class: 'panel', 'data-ui': 'board', role: 'dialog', 'aria-label': title, onsubmit: (e: Event) => {
          e.preventDefault();
          if (input && !input.value.trim()) return input.focus();
          end(input?.value.trim() ?? '');
        } },
        el('h1', { 'data-ui': 'letters' }, title),
        el('p', {}, text),
        input,
        el('div', { class: 'pair' }, yes, el('button', { type: 'button', onclick: () => end(null) }, 'Cancelar')),
      ),
    );
    document.body.append(overlay);
    window.addEventListener('keydown', onKey);
    (input ?? yes).focus();
  });
}

export type RoomInfo = { id: string; mode: string; players: number; phase: string };
const PHASE: Record<string, string> = { waiting: 'esperando', aiming: 'jogando', rolling: 'jogando', over: 'fim de jogo' };
const modeLabel = (m: string) => (m in MODES ? MODES[m as Mode].label : m);

export function renderLobby(root: HTMLElement, name: string, rooms: RoomInfo[] | null, onCreate: (mode: Mode) => void, onRename: () => void) {
  const list =
    rooms === null
      ? el('p', { class: 'muted' }, 'Carregando mesas…')
      : rooms.length === 0
        ? el('p', { class: 'muted' }, 'Nenhuma mesa aberta. Crie uma e mande o link no grupo.')
        : el(
            'ul',
            { class: 'rooms' },
            ...rooms.map((r) =>
              el(
                'li',
                { 'data-ui': 'plaque' },
                el('span', { class: 'code' }, r.id),
                el('span', {}, modeLabel(r.mode)),
                el('span', { class: 'muted' }, `${r.players}/${MAX_SEATS} · ${PHASE[r.phase] ?? r.phase}`),
                el('a', { class: 'button', 'data-ui': 'key', href: '#' + r.id }, r.phase === 'waiting' ? 'Entrar' : 'Assistir'),
              ),
            ),
          );
  root.replaceChildren(
    el(
      'div',
      { class: 'lobby' },
      el(
        'header',
        { class: 'hero', 'data-ui': 'board' },
        el('div', {}, el('h1', { 'data-ui': 'letters' }, 'Sinuquinha do Pix'), el('p', {}, 'Mesa de bar com os amigos. Sem cadastro: crie a mesa e mande o link.')),
        el('span', { class: 'hero-balls', 'data-ui': 'setup', 'data-mode': 'eightball', 'aria-hidden': 'true' }),
        el('button', { type: 'button', onclick: onRename }, `${name} · trocar`),
      ),
      // antes dos modos: quem chega para jogar com os amigos acha a mesa deles logo
      el('section', {}, el('h2', {}, 'Mesas abertas'), list),
      el('section', {}, el('h2', {}, 'Criar mesa'), el('div', { class: 'modes' }, ...(Object.keys(MODES) as Mode[]).map((m) =>
        el(
          'div',
          { class: 'mode-card', 'data-ui': 'card', 'data-tone': CLOTH[m] },
          el('span', { class: 'mode-balls', 'data-ui': 'setup', 'data-mode': m, 'aria-hidden': 'true' }),
          el('b', {}, MODES[m].label),
          el('span', {}, RULES[m].tagline),
          el('small', {}, seatsText(m)),
          el(
            'div',
            { class: 'mode-actions' },
            el('button', { type: 'button', class: 'primary', onclick: () => onCreate(m) }, 'Criar mesa'),
            el('button', { type: 'button', onclick: () => showRules(m) }, 'Regras'),
          ),
        ),
      ))),
    ),
  );
}
// o pano de cada modo no lobby
const CLOTH: Record<Mode, Token> = { eightball: 'feltro', free: 'azul', sinuca: 'vinho', snooker: 'feltro', powers: 'roxo', matamata: 'vinho' };

// "1, 2, 4, 6 ou 8 jogadores", "1 a 8 jogadores"
function seatsText(mode: Mode): string {
  const n = MODES[mode].seats;
  const contiguous = n.every((v, i) => i === 0 || v === n[i - 1] + 1);
  return `${contiguous ? `${n[0]} a ${n[n.length - 1]}` : `${n.slice(0, -1).join(', ')} ou ${n[n.length - 1]}`} jogadores`;
}

export function screen(root: HTMLElement, title: string, text: string, button: string, onClick: () => void) {
  root.replaceChildren(el('div', { class: 'overlay' }, el('div', { class: 'panel', 'data-ui': 'board' }, el('h1', { 'data-ui': 'letters' }, title), el('p', {}, text), el('button', { type: 'button', class: 'primary', onclick: onClick }, button))));
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string) {
  let t = document.getElementById('toast');
  if (!t) document.body.append((t = el('div', { id: 'toast', 'data-ui': 'plaque', role: 'status' })));
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t!.classList.remove('show'), 3500);
}

// no celular a barra usa só o essencial de cada botão; o resto do texto aparece nas telas maiores
const wide = (text: string) => el('span', { class: 'wide' }, text);

const GROUP = { solids: 'lisas', stripes: 'listradas' };
const MATA_COLOR = { red: 'vermelhas', yellow: 'amarelas' };
const ITEM_HELP: Record<Item, string> = {
  giant: 'Caçapas com o dobro do tamanho nesta tacada',
  bomb: 'A primeira bola que a branca acertar empurra as que estão em volta',
  ice: 'Atrito pela metade: as bolas deslizam bem mais',
  double: 'O que você encaçapar nesta tacada vale o dobro',
};
// menu de expulsar aberto: continua aberto (com os votos atualizados) quando a mesa muda
let kickOpen = false;
// painel de jogadas aberto ou fechado: preferência de cada um, guardada no navegador
let logOpen = (() => {
  try {
    return localStorage.getItem('sinuca:log') === '1';
  } catch {
    return false;
  }
})();

// o que o jogador da vez precisa saber da regra, numa linha
export function targetText(g: GameState): string {
  if (g.mode === 'matamata') {
    const c = g.groups[g.turn % 2];
    if (c === null) return 'Mesa aberta: a primeira bola que cair define a cor de cada lado';
    return leftOf(g.balls, c).length === 1 ? 'Última bola: tem que cantar a caçapa' : `Na vez: ${MATA_COLOR[c]}`;
  }
  if (g.mode === 'sinuca') {
    const on = ballOn(g.balls);
    if (on === null) return '';
    if (g.secondFree) return 'Tacada livre: qualquer bola vale';
    const base = `Bola da vez: ${COLOR_NAME[on]} (${on})`;
    return g.mustBallOn ? `${base}. Agora tem que ser nela` : base;
  }
  if (g.mode === 'snooker') {
    const t = target(g);
    if (t === 'red') return 'Alvo: uma vermelha';
    if (t === 'color') return 'Alvo: uma cor';
    return `Alvo: ${COLOR_NAME[valueOf(t)]} (${valueOf(t)})`;
  }
  return '';
}

export function renderHud(
  root: HTMLElement,
  room: PublicRoom,
  you: { seat: number | null; voted: number[]; kicked: boolean; admitted: number[]; joinId: number | null },
  online: boolean,
  status: string,
  muted: boolean,
  animating: boolean,
  music: TrackId,
  musicVol: number,
  act: { sit(seat: number | null): void; start(): void; rematch(): void; rerack(): void; reset(): void; kick(seat: number, name: string, decides: boolean): void; copy(): void; lobby(): void; mute(): void; skip(): void; music(id: TrackId): void; musicVolume(v: number): void; video(): void; stopVideo(): void; videoMini(): boolean; toggleVideo(): void; timer(seconds: number): void; join(): void; admit(id: number): void; arm(item: Item): void; armed(): Item | null; call(p: number): void; called(): number | null },
) {
  const g = room.game;
  const waiting = room.phase === 'waiting';
  const teams = room.mode === 'eightball' || room.mode === 'matamata';
  const seatCount = g ? g.seats : MAX_SEATS;
  const again = () => renderHud(root, room, you, online, status, muted, animating, music, musicVol, act);
  // pedido para entrar: precisa de mais da metade dos jogadores sentados e conectados
  const joinNeed = Math.floor(room.seats.filter((x) => x?.connected).length / 2) + 1;
  const joinBox = () => {
    const mine = (room.joinRequests ?? []).find((j) => j.id === you.joinId);
    const text = you.kicked ? 'Você foi expulso desta mesa.' : 'A partida já começou.';
    return el(
      'div',
      { class: 'status join-box', 'data-ui': 'plaque', role: 'status' },
      mine ? `${text} Pedido enviado: ${mine.votes} de ${joinNeed} votos.` : `${text} `,
      !mine && el('button', { type: 'button', class: 'primary', onclick: act.join }, you.kicked ? 'Pedir para voltar' : 'Pedir para entrar'),
    );
  };
  // Snooker com poderes: os seus poderes, para escolher um antes de tacar (só na sua vez)
  const powersRow = () => {
    if (g?.mode !== 'snooker' || !g.stock || you.seat === null) return null;
    const mine = g.stock[you.seat] ?? [];
    const myTurn = room.phase === 'aiming' && !room.rolling && g.turn === you.seat;
    const armed = act.armed();
    const count = (i: Item) => mine.filter((x) => x === i).length;
    return el(
      'div',
      { class: 'status powers', 'data-ui': 'rail' },
      mine.length ? wide('Seus poderes') : 'Seus poderes:',
      ...(mine.length
        ? ITEMS.filter((i) => mine.includes(i)).map((i) =>
            el(
              'button',
              { type: 'button', 'data-ui': 'token', class: armed === i ? 'on' : '', disabled: !myTurn, 'aria-pressed': String(armed === i), title: ITEM_HELP[i], onclick: () => act.arm(i) },
              // no celular só a palavra que diz qual é: gigante, explosiva, gelo, dobro
              icon(i),
              el('span', {}, wide(ITEM_NAME[i].replace(/\S+$/, '')), ITEM_NAME[i].match(/\S+$/)![0], count(i) > 1 ? ` ×${count(i)}` : wide(' ×1')),
            ),
          )
        : [el('span', { class: 'muted' }, 'encaçape uma cor para ganhar')]),
    );
  };
  // mata-mata: cantar a caçapa da última bola, com os botões no desenho da mesa (vista de cima, deitada)
  const callRow = () => {
    if (!g || you.seat === null || root.matches('.rolling') || !needsCall(room)) return null;
    if (!isTeamGame(g) || (g.turn !== you.seat && !(g.seats > 2 && g.turn % 2 === you.seat % 2 && !room.seats[g.turn]?.connected))) return null;
    const called = act.called();
    // turn: para onde a seta aponta, em graus a partir do alto
    const btn = (p: number, turn: number) =>
      el('button', { type: 'button', 'data-ui': 'pocket', class: called === p ? 'on' : '', 'aria-pressed': String(called === p), 'aria-label': 'Cantar esta caçapa', title: 'Cantar esta caçapa', onclick: () => act.call(p) }, icon('arrow', turn));
    return el(
      'div',
      { class: 'status call-row', 'data-ui': 'rail' },
      wide('Última bola: cante a caçapa'),
      // com a tela em pé a mesa aparece girada (câmera em scene.ts): o CSS mostra as setas do lado certo
      el('div', { class: 'call-grid' }, btn(0, -45), btn(4, 0), btn(1, 45), btn(3, -135), btn(5, 180), btn(2, 135)),
      el('div', { class: 'call-grid upright' }, btn(3, -45), btn(0, 45), btn(5, -90), btn(4, 90), btn(2, -135), btn(1, 135)),
    );
  };
  // bloco da barra: título pequeno e os comandos lado a lado
  const group = (title: string, ...children: (HTMLElement | false | null | undefined)[]) =>
    el('div', { class: 'tool-group', 'data-ui': 'rail', role: 'group', 'aria-label': title }, el('span', { class: 'tool-title' }, title), ...children);
  // votar para expulsar, num menu em janela (pedido do Fernando, 17/10/2026): uma linha por jogador, com votos/necessários
  const others = you.seat === null ? [] : room.seats.flatMap((x, i) => (x && i !== you.seat ? [{ i, name: x.name }] : []));
  const kickMenu = () => {
    const close = () => {
      kickOpen = false;
      again();
    };
    const overlay: HTMLElement = el(
      'div',
      { class: 'overlay kick-overlay', onclick: (e: Event) => e.target === overlay && close() },
      el(
        'div',
        { class: 'panel kick-menu', 'data-ui': 'board', role: 'dialog', 'aria-label': 'Votar para expulsar' },
        el('h2', { 'data-ui': 'letters' }, 'Votar para expulsar'),
        el('p', { class: 'muted' }, 'Sai quem tiver votos de mais da metade dos outros jogadores. Quem sai fica assistindo, a vez dele é pulada, e só volta se vocês votarem.'),
        el(
          'ul',
          {},
          ...others.map(({ i, name }) => {
            const votes = room.kickVotes?.[i] ?? 0;
            const need = Math.floor(room.seats.filter((x, j) => x?.connected && j !== i).length / 2) + 1;
            const mine = you.voted.includes(i);
            return el(
              'li',
              {},
              el('b', {}, name),
              el('span', { class: 'muted' }, `${votes}/${need} votos`),
              el('button', { type: 'button', 'data-tone': mine ? 'rubi' : null, 'aria-pressed': String(mine), onclick: () => act.kick(i, name, !mine && votes + 1 >= need) }, mine ? 'Tirar voto' : 'Votar'),
            );
          }),
        ),
        el('button', { type: 'button', onclick: close }, 'Fechar'),
      ),
    );
    return overlay;
  };
  const seats = room.seats.slice(0, seatCount).map((s, i) => {
    const team = teams ? ` team-${i % 2}` : '';
    const group = g?.mode === 'eightball' ? g.groups[i % 2] : null;
    const mata = g?.mode === 'matamata' ? g.groups[i % 2] : null;
    const score = g && 'scores' in g ? g.scores[i] : null;
    const turn = g && !room.rolling && room.phase === 'aiming' && g.turn === i;
    if (!s) {
      // na partida, lugar vazio (de quem foi expulso) não aparece; na espera, é onde alguém senta
      if (!waiting) return null;
      return el('li', { class: `seat empty${team}`, 'data-ui': 'seat' }, you.seat !== i ? el('button', { type: 'button', onclick: () => act.sit(i) }, 'Sentar', wide(' aqui')) : 'livre');
    }
    return el(
      'li',
      { class: `seat${team}${turn ? ' turn' : ''}${i === you.seat ? ' me' : ''}`, 'data-ui': 'seat' },
      el('span', { class: `dot ${s.connected ? 'on' : 'off'}`, 'data-ui': 'lamp', title: s.connected ? 'conectado' : 'desconectado' }),
      el('b', {}, s.name),
      group && el('small', {}, `${GROUP[group]} · faltam ${left(g!, group)}`),
      mata && g?.mode === 'matamata' && el('small', {}, `${MATA_COLOR[mata]} · faltam ${leftOf(g.balls, mata).length}`),
      score !== null && el('span', { class: 'score', 'data-ui': 'score' }, String(score)),
      g?.mode === 'snooker' && g.stock && el('small', { class: 'stock', title: 'Poderes guardados' }, icon('bolt'), String(g.stock[i]?.length ?? 0)),
    );
  });
  const seated = room.seats.filter(Boolean).length;
  const canStart = MODES[room.mode].seats.includes(seated);
  const winners = g ? winnersOf(g) : null;
  const winnerNames = (winners ?? []).map((i) => room.seats[i]?.name).filter(Boolean).join(' e ');
  const calling = callRow();
  const rule = calling ? (act.called() === null ? 'Última bola: toque na caçapa' : 'Caçapa cantada') : g && room.phase === 'aiming' ? targetText(g) : '';
  // "Sua vez." e, separado, como jogar (texto de main.ts): no celular o como jogar dá lugar à regra da vez
  const [now, how] = status.split(/ (?=Mire, )/);

  root.replaceChildren(...[
    el(
      'div',
      { class: 'hud-top', 'data-ui': 'rail' },
      el('button', { type: 'button', onclick: act.lobby, 'aria-label': 'Voltar ao lobby' }, '‹ Lobby'),
      el('button', { type: 'button', class: 'code', onclick: act.copy, title: 'Copiar link da mesa' }, room.id, icon('copy'), wide('copiar link')),
      el('span', { class: `dot ${online ? 'on' : 'off'}`, 'data-ui': 'lamp', title: online ? 'conectado' : 'reconectando…' }),
      el('span', { class: 'mode-name' }, MODES[room.mode].label),
    ),
    // todas as opções à vista, em 3 blocos por assunto (pedido do Fernando, 17/10/2026)
    el(
      'div',
      { class: 'toolbar' },
      group(
        'Som e vídeo',
        el('button', { type: 'button', 'data-tone': 'nogueira', 'aria-pressed': String(!muted), onclick: act.mute, 'aria-label': 'Sons', title: 'Sons do jogo (tacada, bolas, caçapa)' }, icon(muted ? 'muted' : 'sound'), wide('Sons')),
        el('select', { 'data-ui': 'select', 'aria-label': 'Música de fundo', onchange: (e: Event) => act.music((e.target as HTMLSelectElement).value as TrackId) }, ...TRACKS.map((t) => el('option', { value: t.id, selected: t.id === music }, t.label))),
        el('input', { type: 'range', 'data-ui': 'slider', min: '0', max: '100', value: String(Math.round(musicVol * 100)), 'aria-label': 'Volume da música e do vídeo (só no seu aparelho)', title: 'Volume da música e do vídeo (só no seu aparelho)', oninput: (e: Event) => act.musicVolume(Number((e.target as HTMLInputElement).value) / 100) }),
        el('button', { type: 'button', onclick: act.video, title: 'Vídeo do YouTube que a mesa toda ouve; substitui o que estiver tocando' }, icon('play'), room.video ? 'Trocar' : 'Vídeo', room.video && wide(' vídeo')),
        room.video && el('button', { type: 'button', onclick: act.stopVideo, title: `Colocado por ${room.video.by}` }, 'Tirar', wide(' vídeo')),
        room.video && el('button', { type: 'button', onclick: act.toggleVideo }, act.videoMini() ? 'Mostrar' : 'Esconder', wide(' vídeo')),
      ),
      group(
        'Mesa',
        you.seat !== null &&
          el(
            'select',
            { 'data-ui': 'select', 'aria-label': 'Tempo por jogada', title: 'Tempo por jogada: ao acabar, taca com a mira e a força do momento', onchange: (e: Event) => act.timer(Number((e.target as HTMLSelectElement).value)) },
            ...TIMER_OPTIONS.map((t) => el('option', { value: String(t), selected: t === (room.turnLimit ?? 0) }, t ? `${t} s por jogada` : 'Sem limite')),
          ),
        el(
          'button',
          {
            type: 'button',
            'aria-pressed': String(logOpen),
            onclick: () => {
              logOpen = !logOpen;
              try {
                localStorage.setItem('sinuca:log', logOpen ? '1' : '0');
              } catch {}
              again();
            },
          },
          logOpen ? wide('Esconder jogadas') : 'Jogadas',
          logOpen && el('span', { class: 'narrow' }, 'Jogadas'),
        ),
        !waiting && you.seat !== null && el('button', { type: 'button', onclick: act.reset, title: 'Volta para a espera: o placar zera e entra quem quiser' }, 'Nova partida'),
        others.length > 0 &&
          el(
            'button',
            {
              type: 'button',
              onclick: () => {
                kickOpen = true;
                again();
              },
            },
            'Expulsar…',
          ),
      ),
      group('Ajuda', el('button', { type: 'button', onclick: () => showRules(room.mode) }, 'Regras'), el('button', { type: 'button', onclick: () => showRules(room.mode, true) }, 'Controles')),
    ),
    el('ul', { class: 'seats' }, ...seats),
    g && tray(room.mode, g),
    animating && el('button', { type: 'button', class: 'skip', onclick: act.skip }, 'Pular', icon('skip')),
    el(
      'div',
      { class: 'turn-line' },
      el('div', { class: 'status main', 'data-ui': now ? 'plaque' : null }, now, how && el('span', { class: now.length > 30 ? 'how wide' : 'how' }, ' Mire, escolha a força e aperte Tacar', wide(' (ou Espaço)'), '.')),
      rule && el('div', { class: 'status rule', 'data-ui': 'plaque' }, rule),
      room.mode === 'free' && room.phase === 'aiming' && you.seat !== null && el('button', { type: 'button', class: 'rerack', onclick: act.rerack }, 'Arrumar mesa'),
      you.seat === null && !waiting && el('div', { class: 'badge', 'data-ui': 'plaque', 'data-tone': 'azul' }, 'assistindo'),
    ),
    powersRow(),
    calling,
    el(
      'div',
      { class: 'notices' },
      // entrar no meio do jogo ou voltar depois de expulso: quem assiste pede, os sentados votam (pedido do Fernando, 17/10/2026)
      you.seat === null && (you.kicked || !waiting) && joinBox(),
      // votação aberta aparece para todos, não só no menu (pedido do Fernando, 17/10/2026)
      ...room.seats.flatMap((x, i) => {
        const votes = room.kickVotes?.[i] ?? 0;
        if (!x || votes === 0) return [];
        const need = Math.floor(room.seats.filter((y, j) => y?.connected && j !== i).length / 2) + 1;
        const mine = you.voted.includes(i);
        const who = i === you.seat ? 'você' : x.name;
        return [
          el(
            'div',
            { class: 'status kick-alert', 'data-ui': 'plaque', 'data-tone': 'rubi', role: 'status' },
            `Votação para expulsar ${who}: ${votes} de ${need} votos. `,
            you.seat !== null && i !== you.seat && el('button', { type: 'button', 'aria-pressed': String(mine), onclick: () => act.kick(i, x.name, !mine && votes + 1 >= need) }, mine ? 'Tirar voto' : 'Votar'),
          ),
        ];
      }),
      ...(you.seat === null
        ? []
        : (room.joinRequests ?? []).map((j) => {
            const mine = you.admitted.includes(j.id);
            return el(
              'div',
              { class: 'status kick-alert join-alert', 'data-ui': 'plaque', 'data-tone': 'azul', role: 'status' },
              `${j.name} pediu para entrar: ${j.votes} de ${joinNeed} votos. `,
              el('button', { type: 'button', 'aria-pressed': String(mine), onclick: () => act.admit(j.id) }, mine ? 'Tirar voto' : 'Deixar entrar'),
            );
          })),
    ),
    logOpen &&
      el(
        'ol',
        { class: 'log', 'data-ui': 'slate', 'aria-label': 'Jogadas' },
        ...((room.log ?? []).length ? [...room.log].reverse().map((t) => el('li', {}, t)) : [el('li', { class: 'muted' }, 'Nenhuma jogada ainda.')]),
      ),
    waiting &&
      el(
        'div',
        { class: 'center-actions', 'data-ui': 'board' },
        el('p', {}, canStart ? 'Todos prontos?' : `${MODES[room.mode].label}: começa com ${seatsText(room.mode)} sentados.`),
        you.seat !== null && el('button', { type: 'button', class: 'primary', disabled: !canStart, onclick: act.start }, 'Começar'),
        you.seat !== null && el('button', { type: 'button', onclick: () => act.sit(null) }, 'Assistir'),
        you.seat === null && el('p', { class: 'muted' }, 'Você está assistindo. Toque em "Sentar aqui" num lugar livre.'),
      ),
    room.phase === 'over' &&
      el(
        'div',
        { class: 'center-actions victory', 'data-ui': 'board' },
        winnerNames && icon('trophy'),
        el('h2', { 'data-ui': 'letters' }, winnerNames ? `${winnerNames} ${(winners?.length ?? 0) > 1 ? 'venceram' : 'venceu'}!` : 'Fim de jogo'),
        g && 'scores' in g && board(room, g.scores, winners ?? []),
        you.seat !== null && el('button', { type: 'button', class: 'primary', onclick: act.rematch }, 'Revanche'),
        you.seat !== null && el('button', { type: 'button', onclick: act.reset }, 'Nova partida (abrir lugares)'),
      ),
  ].filter((c): c is HTMLElement => !!c));
  // fora do HUD: as janelas ficam por cima do texto dele
  document.querySelector('.kick-overlay')?.remove();
  if (kickOpen && others.length > 0) document.body.append(kickMenu());
}

// quantas bolas do grupo ainda estão na mesa (bola 8)
function left(g: GameState, group: 'solids' | 'stripes'): number {
  return g.balls.filter((b) => !b.pocketed && (group === 'solids' ? b.id >= 1 && b.id <= 7 : b.id >= 9)).length;
}

// bandeja: as bolas que já caíram, na ordem do número
function tray(mode: Mode, g: GameState): HTMLElement | null {
  const down = g.balls.filter((b) => b.pocketed && b.id !== 0).sort((a, b) => a.id - b.id);
  if (!down.length) return null;
  return el(
    'div',
    { class: 'tray', 'data-ui': 'rack', 'aria-label': 'Bolas encaçapadas' },
    ...down.map((b) => {
      return el('span', { class: 'mini', 'data-ui': 'ball', 'data-ball': `${mode}:${b.id}`, title: ballLook(mode, b.id).label || 'bola' });
    }),
  );
}

// contagem do limite de tempo; null esconde
export const turnClock = () => el('div', { class: 'turn-clock', 'data-ui': 'clock', hidden: true, role: 'timer' });
export function setClock(clock: HTMLElement, name: string, left: number | null) {
  clock.hidden = left === null;
  if (left === null) return;
  clock.replaceChildren(el('span', { class: 'wide' }, `${name}: `), `${Math.max(0, left)} s`);
  clock.classList.toggle('low', left <= 5);
}

// aviso grande e curto no meio da tela ("Sua vez!", "Falta!", "Na caçapa!")
export function banner(text: string, kind: 'turn' | 'foul' | 'good' = 'turn') {
  document.querySelector('.banner')?.remove();
  const b = el('div', { class: `banner ${kind}`, 'data-ui': 'banner', 'data-tone': kind === 'foul' ? 'rubi' : kind === 'good' ? 'latao' : 'marfim', role: 'status' }, text);
  document.body.append(b);
  setTimeout(() => b.remove(), 1600);
}

// placar final, do maior para o menor
function board(room: PublicRoom, scores: number[], winners: number[]): HTMLElement {
  const rows = scores.map((pts, i) => ({ i, pts, name: room.seats[i]?.name ?? '—' })).sort((a, b) => b.pts - a.pts);
  return el('ul', { class: 'board' }, ...rows.map((r) => el('li', { 'data-ui': 'plaque', 'data-tone': winners.includes(r.i) ? 'mogno' : null }, el('span', {}, r.name), el('b', {}, String(r.pts)))));
}

// menu de regras do modo, com os controles no fim; só os controles pelo botão Controles da mesa
export function showRules(mode: Mode, onlyControls = false) {
  document.querySelector('.rules-overlay')?.remove();
  const close = () => overlay.remove();
  const overlay = el(
    'div',
    { class: 'overlay rules-overlay', onclick: (e: Event) => e.target === overlay && close() },
    el(
      'div',
      { class: 'panel rules', 'data-ui': 'board', role: 'dialog', 'aria-label': 'Regras de ' + MODES[mode].label },
      el('h1', { 'data-ui': 'letters' }, onlyControls ? 'Controles' : MODES[mode].label),
      el(
        'div',
        { class: 'rules-text' },
        ...(onlyControls ? [] : [el('p', {}, RULES[mode].tagline), el('h2', {}, 'Regras'), el('ul', {}, ...RULES[mode].items.map((t) => el('li', {}, t))), el('h2', {}, 'Controles')]),
        el('ul', {}, ...CONTROLS.map((t) => el('li', {}, t))),
      ),
      el('button', { type: 'button', class: 'primary', onclick: close }, 'Entendi'),
    ),
  );
  document.body.append(overlay);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      close();
      window.removeEventListener('keydown', onKey);
    }
  };
  window.addEventListener('keydown', onKey);
}
