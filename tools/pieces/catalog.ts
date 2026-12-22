// What the game's interface is made of: every piece and every whole screen, with a name, where it lives and where it is used.
// Only data, so that the IDE, the pieces page, the agents and the tests read the same list. A piece missing here is a type error.
import type { PieceId } from '../../src/client/ui3d/pieces.ts';

export type ScreenId =
  | 'lobby' | 'lobby-empty' | 'waiting' | 'my-turn' | 'their-turn' | 'rolling' | 'powers' | 'call' | 'full' | 'log' | 'votes' | 'watching' | 'over'
  | 'name' | 'not-found' | 'kick' | 'rules' | 'controls' | 'toast' | 'turn' | 'foul' | 'pocketed';
type Words = { group: string; name: string; about: string; file: string };
export type PieceEntry = Words & { kind: 'piece'; id: PieceId };
export type ScreenEntry = Words & { kind: 'screen'; id: ScreenId; pieces: PieceId[] };
export type Entry = PieceEntry | ScreenEntry;

const UI = 'src/client/ui.ts';
const PIECES = 'src/client/ui3d/pieces.ts';
const lobby: PieceId[] = ['board', 'letters', 'setup', 'key', 'card'];
const table: PieceId[] = ['rail', 'key', 'icon', 'lamp', 'select', 'slider', 'seat', 'plaque', 'spin', 'power', 'clock'];

const screens: Record<ScreenId, [group: string, name: string, about: string, pieces: PieceId[], file?: string]> = {
  lobby: ['Lobby', 'Lobby', 'A entrada: o título, os seis modos e as mesas abertas.', [...lobby, 'plaque']],
  'lobby-empty': ['Lobby', 'Sem mesa aberta', 'O lobby quando ninguém está jogando.', lobby],
  waiting: ['Mesa', 'Esperando jogadores', 'Os lugares vazios e o quadro de começar.', [...table, 'board']],
  'my-turn': ['Mesa', 'Sua vez', 'A tela principal: placar, opções e a coluna da tacada.', [...table, 'rack', 'ball']],
  'their-turn': ['Mesa', 'Vez do outro', 'A força e o efeito de quem joga, só para olhar.', [...table, 'rack', 'ball']],
  rolling: ['Mesa', 'Bolas rolando', 'Durante a tacada, com o botão de pular.', [...table, 'rack', 'ball']],
  powers: ['Mesa', 'Com poderes', 'Snooker com poderes: a bandeja de fichas.', [...table, 'rack', 'ball', 'score', 'token']],
  call: ['Mesa', 'Cantar a caçapa', 'A última bola do mata-mata.', [...table, 'rack', 'ball', 'pocket']],
  full: ['Mesa', 'Mesa cheia', 'Oito jogadores e os últimos segundos.', [...table, 'rack', 'ball', 'score']],
  log: ['Mesa', 'Jogadas', 'A lista do que aconteceu, aberta ao lado da mesa.', [...table, 'rack', 'ball', 'slate']],
  votes: ['Mesa', 'Votações', 'Votar para expulsar e para deixar alguém entrar.', [...table, 'rack', 'ball']],
  watching: ['Mesa', 'Assistindo', 'Quem entrou sem lugar na mesa.', [...table, 'rack', 'ball']],
  over: ['Mesa', 'Fim de jogo', 'A taça, os pontos e a revanche.', [...table, 'rack', 'ball', 'score', 'board', 'letters']],
  name: ['Janelas', 'Seu apelido', 'A primeira visita.', [...lobby, 'plaque', 'field']],
  'not-found': ['Janelas', 'Mesa não encontrada', 'O link de uma mesa que acabou.', ['board', 'letters', 'key']],
  kick: ['Janelas', 'Votar para expulsar', 'Um jogador por linha.', [...table, 'board', 'letters']],
  rules: ['Janelas', 'Regras do modo', 'Aberta pelo lobby e pela mesa. Só o texto rola.', [...lobby, 'plaque']],
  controls: ['Janelas', 'Controles', 'Como mirar e tacar.', [...table, 'rack', 'ball', 'board', 'letters']],
  toast: ['Avisos', 'Aviso rápido', 'Some sozinho em alguns segundos.', [...table, 'rack', 'ball']],
  turn: ['Avisos', 'Sua vez!', 'As letras saltam, param e vão embora.', [...table, 'rack', 'ball', 'banner']],
  foul: ['Avisos', 'Falta!', 'O mesmo salto, em vermelho.', [...table, 'rack', 'ball', 'banner']],
  pocketed: ['Avisos', 'Na caçapa!', 'O mesmo salto, em latão.', [...table, 'rack', 'ball', 'banner']],
};

const pieces: Record<PieceId, [group: string, name: string, about: string]> = {
  key: ['Teclas e campos', 'Tecla', 'Todo botão do jogo. Desce quando apertada e leva o texto junto; a principal é de feltro.'],
  select: ['Teclas e campos', 'Lista', 'Música e tempo por jogada. A lista aberta é a do aparelho.'],
  slider: ['Teclas e campos', 'Volume', 'A bola vermelha corre no trilho de latão.'],
  field: ['Teclas e campos', 'Campo de texto', 'O apelido e o endereço do vídeo.'],
  rail: ['Madeiras', 'Bandeja', 'Junta teclas do mesmo assunto.'],
  plaque: ['Madeiras', 'Placa', 'Uma frase: a vez, a regra, os avisos e as linhas do resultado.'],
  board: ['Madeiras', 'Quadro', 'A mesinha das janelas: moldura de madeira em volta do feltro.'],
  slate: ['Madeiras', 'Lousa', 'A lista de jogadas.'],
  card: ['Madeiras', 'Cartão de modo', 'Uma mesa por modo, cada uma com a cor do seu pano.'],
  screen: ['Madeiras', 'TV', 'A moldura do vídeo. O vídeo dentro dela é do YouTube.'],
  seat: ['Placar', 'Lugar', 'O jogador e a cor do time; o aro de latão diz de quem é a vez.'],
  score: ['Placar', 'Pontos', 'A plaquinha de marfim.'],
  lamp: ['Placar', 'Luz de conexão', 'Verde conectado, vermelha caiu.'],
  rack: ['Placar', 'Calha', 'Guarda as bolas que caíram.'],
  ball: ['Placar', 'Bola', 'A mesma pintura das bolas da mesa.'],
  clock: ['Placar', 'Relógio', 'O tempo da jogada; vermelho no fim.'],
  power: ['Na hora de tacar', 'Força', 'O taco recua da bola branca: quanto mais longe, mais forte.'],
  spin: ['Na hora de tacar', 'Efeito', 'O ponto vermelho mostra onde o taco bate na branca.'],
  token: ['Na hora de tacar', 'Ficha de poder', 'Azul quando vai na próxima tacada.'],
  pocket: ['Na hora de tacar', 'Caçapa', 'Para cantar onde a última bola cai.'],
  icon: ['Figuras e letras', 'Figuras', 'No lugar dos emojis, que mudavam em cada aparelho.'],
  setup: ['Figuras e letras', 'Arrumação', 'As bolas de cada modo, nos cartões do lobby.'],
  letters: ['Figuras e letras', 'Título', 'O texto continua na página, para o leitor de tela.'],
  banner: ['Figuras e letras', 'Letreiro', 'Salta no meio da mesa.'],
};

export const CATALOG: Entry[] = [
  ...Object.entries(screens).map(([id, [group, name, about, list, file = UI]]): Entry => ({ kind: 'screen', id: id as ScreenId, group, name, about, file, pieces: list })),
  ...Object.entries(pieces).map(([id, [group, name, about]]): Entry => ({ kind: 'piece', id: id as PieceId, group, name, about, file: PIECES })),
];
export const usesOf = (id: PieceId) => CATALOG.filter((e): e is ScreenEntry => e.kind === 'screen' && e.pieces.includes(id));
export const addressOf = (id: string) => `http://127.0.0.1:5192/tools/ide/?show=${id}`;
