/// <reference types="vite/client" />
// A interface em 3D e o catálogo dela na IDE (tools/pieces): os dois têm de dizer a mesma coisa.
import { expect, it } from 'vitest';
import { CATALOG, usesOf } from '../tools/pieces/catalog.ts';

const code = Object.values(import.meta.glob<string>('../src/client/*.ts', { query: '?raw', import: 'default', eager: true })).join('\n');
const pieces = CATALOG.filter((e) => e.kind === 'piece').map((e) => e.id);

it('toda peça usada no jogo está no catálogo, e toda peça do catálogo é usada', () => {
  const used = new Set([...code.matchAll(/(?:data-ui['"]?[:=]\s?(?:\w+ \? )?|dataset\.ui \?\?= )['"](\w+)/g)].map((m) => m[1]));
  expect([...used].sort()).toEqual([...pieces].sort());
});

it('cada tela e cada peça tem um endereço só', () => {
  expect(new Set(CATALOG.map((e) => e.id)).size).toBe(CATALOG.length);
  // a moldura do vídeo só aparece com um vídeo do YouTube na mesa
  expect(pieces.filter((id) => !usesOf(id).length)).toEqual(['screen']);
});
