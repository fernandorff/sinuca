// The names he reads for the numbers of src/shared/data, and the unit each one is shown in.
import modes from '../../src/shared/data/modes.json' with { type: 'json' };
import physics from '../../src/shared/data/physics.json' with { type: 'json' };
import tables from '../../src/shared/data/tables.json' with { type: 'json' };
import type { Item } from '../../src/shared/physics.ts';
import { MODES, type Mode } from '../../src/shared/rules/index.ts';
import { SNOOKER } from '../../src/shared/table.ts';

type Row = { name: string; value: number; unit: string };
export type Group = { name: string; rows: Row[] };
type Label = [name: string, unit?: string, times?: number];
type Labels<T> = Partial<Record<keyof T, Label>>;

const CUSHION: Labels<typeof physics> = { cushionReturn: ['Quanto a tabela devolve'], cushionSpin: ['Efeito na saída'] };
const CLOTH: Labels<typeof physics> = { slideFriction: ['Atrito deslizando'], rollFriction: ['Atrito rolando'], ballReturn: ['Quanto a batida devolve'], ballFriction: ['Atrito entre bolas'] };
const CUE: Labels<typeof physics> = { maxSpeed: ['Velocidade máxima', 'm/s'], followDraw: ['Seguida e puxada'], sideSpin: ['Efeito lateral'], sideFade: ['Efeito que fica por passo'] };
// the files hold the radius; he reads the whole width. A ball falls when its centre is inside the hole of the physics, and the
// mouth is only what the table draws
const TABLE: Labels<typeof tables.snooker> = {
  length: ['Comprimento', 'm'], width: ['Largura', 'm'], ball: ['Bola', 'cm', 200], cornerPocket: ['Onde a bola cai, canto', 'cm', 200], sidePocket: ['Onde a bola cai, meio', 'cm', 200],
  sideOut: ['Caçapa do meio, recuo', 'cm', 100], cornerMouth: ['Boca desenhada, canto', 'cm', 100], sideMouth: ['Boca desenhada, meio', 'cm', 200],
  baulk: ['Linha de saída', 'cm', 100], d: ['Raio do D', 'cm', 100], blackFromEnd: ['Preta até a tabela', 'cm', 100],
};
const POWERS: Partial<Record<Item, Labels<typeof modes.powers>>> = {
  giant: { giantPocket: ['Tamanho da caçapa', 'vezes'] },
  ice: { iceFriction: ['Atrito do pano', 'vezes'] },
  bomb: { bombRadius: ['Alcance da explosão', 'cm', 100], bombSpeed: ['Empurrão da explosão', 'm/s'] },
};

const rows = <T,>(labels: Labels<T>, values: Partial<T>): Row[] =>
  (Object.entries(labels) as [keyof T, Label][]).flatMap(([key, [name, unit = '', times = 1]]) => {
    const value = values[key];
    return typeof value === 'number' ? [{ name, unit, value: Math.round(value * times * 1e4) / 1e4 }] : [];
  });

export function numbersOf(mode: Mode, item?: Item | null): Group[] {
  const snooker = MODES[mode].table === SNOOKER;
  const power = item && POWERS[item];
  return [
    ...(power ? [{ name: 'Poder', rows: rows(power, modes.powers) }] : []),
    { name: 'Tabela', rows: rows(CUSHION, physics) },
    { name: 'Pano e bolas', rows: rows(CLOTH, physics) },
    { name: 'Taco', rows: rows(CUE, physics) },
    { name: snooker ? 'Mesa de snooker' : 'Mesa de pool', rows: rows<typeof tables.snooker>(TABLE, snooker ? tables.snooker : tables.pool) },
  ];
}
