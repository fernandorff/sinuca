// The names he reads for the numbers of src/shared/data, and the unit each one is shown in.
import type { Item } from '../../src/shared/physics.ts';
import type { Mode } from '../../src/shared/rules/index.ts';
import type { Change, Data, FileName } from '../lab/data.ts';
import { tableOf } from '../lab/shots.ts';

export type Row = { name: string; value: string; was?: string; unit: string };
export type Group = { name: string; rows: Row[] };
type Label = [name: string, unit?: string, times?: number];

const CUSHION: Record<string, Label> = { cushionReturn: ['Quanto a tabela devolve'], cushionSpin: ['Efeito na saída'] };
const CLOTH: Record<string, Label> = { slideFriction: ['Atrito deslizando'], rollFriction: ['Atrito rolando'], ballReturn: ['Quanto a batida devolve'], ballFriction: ['Atrito entre bolas'] };
const CUE: Record<string, Label> = { maxSpeed: ['Velocidade máxima', 'm/s'], followDraw: ['Seguida e puxada'], sideSpin: ['Efeito lateral'], sideFade: ['Efeito que fica por passo'] };
// the files hold the radius; he reads the whole width. A ball falls when its centre is inside the hole of the physics, and the
// mouth is only what the table draws
const TABLE: Record<string, Label> = {
  length: ['Comprimento', 'm'], width: ['Largura', 'm'], ball: ['Bola', 'cm', 200], cornerPocket: ['Onde a bola cai, canto', 'cm', 200], sidePocket: ['Onde a bola cai, meio', 'cm', 200],
  sideOut: ['Caçapa do meio, recuo', 'cm', 100], cornerMouth: ['Boca desenhada, canto', 'cm', 100], sideMouth: ['Boca desenhada, meio', 'cm', 200],
  baulk: ['Linha de saída', 'cm', 100], d: ['Raio do D', 'cm', 100], blackFromEnd: ['Preta até a tabela', 'cm', 100],
};
const POWERS: Partial<Record<Item, Record<string, Label>>> = {
  giant: { giantPocket: ['Tamanho da caçapa', 'vezes'] },
  ice: { iceFriction: ['Atrito do pano', 'vezes'] },
  bomb: { bombRadius: ['Alcance da explosão', 'cm', 100], bombSpeed: ['Empurrão da explosão', 'm/s'] },
};
const TABLE_NAME = { pool: 'Mesa de pool', snooker: 'Mesa de snooker' };
// numbers of the rules: no test shot shows them, but a change in one is still told
const RULES: Record<string, Label> = { maxSeats: ['Lugares na mesa'], 'penalty.sinuca': ['Falta na sinuca', 'pontos'], 'penalty.snookerMin': ['Falta mínima no snooker', 'pontos'] };

const decimals = (x: number) => (String(x).split('.')[1] ?? '').length;
const write = (x: number, digits: number) => x.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

// one value, or two with the same number of decimals: "0,75" and "0,80"
function shown([name, unit = '', times = 1]: Label, value: unknown, was?: unknown): Row {
  if (typeof value !== 'number') return { name, unit, value: JSON.stringify(value), ...(was === undefined ? {} : { was: JSON.stringify(was) }) };
  const scale = (x: number) => Math.round(x * times * 1e4) / 1e4;
  if (typeof was !== 'number' || was === value) return { name, unit, value: write(scale(value), decimals(scale(value))) };
  const digits = Math.max(decimals(scale(value)), decimals(scale(was)));
  return { name, unit, value: write(scale(value), digits), was: write(scale(was), digits) };
}

export function numbersOf(now: Data, published: Data | null, mode: Mode, item?: Item | null): Group[] {
  const rows = (labels: Record<string, Label>, values: object, was?: object): Row[] =>
    Object.entries(labels).flatMap(([key, label]) => (key in values ? [shown(label, (values as Record<string, unknown>)[key], (was as Record<string, unknown> | undefined)?.[key])] : []));
  const table = tableOf(mode);
  const power = item && POWERS[item];
  const physics = (name: string, labels: Record<string, Label>) => ({ name, rows: rows(labels, now.physics, published?.physics) });
  return [
    ...(power ? [{ name: 'Poder', rows: rows(power, now.modes.powers, published?.modes.powers) }] : []),
    physics('Tabela', CUSHION),
    physics('Pano e bolas', CLOTH),
    physics('Taco', CUE),
    { name: TABLE_NAME[table], rows: rows(TABLE, now.tables[table], published?.tables[table]) },
  ];
}

// what the reader says of a broken file, with the name he knows before the name in the file
export const errorText = (file: string, wrong: string) =>
  wrong.replace(/^([\w.]+):/, (all, field: string) => {
    const { name } = changeRow({ file: file as FileName, field, before: 0, after: 0 });
    return name.startsWith(`${file}.json`) ? all : `${name} (${field}):`;
  });

// a change of any file, with a name that stands alone: "Mesa de pool, comprimento"
export function changeRow({ file, field, before, after }: Pick<Change, 'field' | 'before' | 'after'> & { file: FileName }): Row {
  const [group, key] = field.split('.');
  const powers = Object.entries(POWERS).find(([, labels]) => key in labels!);
  const label: Label | undefined =
    file === 'physics' ? { ...CUSHION, ...CLOTH, ...CUE }[field]
    : file === 'tables' && TABLE[key] ? [`${TABLE_NAME[group as keyof typeof TABLE_NAME]}, ${TABLE[key][0][0].toLowerCase()}${TABLE[key][0].slice(1)}`, TABLE[key][1], TABLE[key][2]]
    : group === 'powers' && powers ? powers[1]![key]
    : RULES[field];
  return shown(label ?? [`${file}.json, ${field}`], after, before);
}
