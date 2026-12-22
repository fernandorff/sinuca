// As peças da interface em 3D: o que cada `data-ui` da página vira. A lista com nome e uso de cada uma fica na IDE do jogo.
import * as THREE from 'three';
import type { Mode } from '../../shared/rules/index.ts';
import { ballTexture } from '../scene.ts';
import { ICONS, type Icon } from './icons.ts';
import { glow, material, type Token } from './materials.ts';
import { canWrite, facing, frame, mesh, shade, shadow, slab, well, word } from './shapes.ts';

// frame: chamado a cada quadro com os segundos de vida; devolve true enquanto algo se mexe
export type Mounted = { frame?(age: number, still: boolean): boolean };
export type Piece = {
  press?: number; // quantos pixels afunda quando apertada
  live?: boolean; // lê o elemento a cada quadro
  look?(el: HTMLElement): string; // o que, além do tamanho, muda o desenho
  build(g: THREE.Group, w: number, h: number, el: HTMLElement): Mounted | void;
};

const is = (el: HTMLElement, c: string) => el.classList.contains(c);
function toneOf(el: HTMLElement): Token {
  if (el.dataset.tone) return el.dataset.tone as Token;
  if (is(el, 'on') || el.getAttribute('aria-pressed') === 'true') return 'giz';
  return is(el, 'primary') || is(el, 'button') ? 'verde' : 'nogueira';
}
const off = (el: HTMLElement) => (el as HTMLButtonElement).disabled ?? false;

function key(g: THREE.Group, w: number, h: number, tone: Token, disabled: boolean, r = 9) {
  const d = Math.min(12, Math.max(6, h * 0.26));
  g.add(shadow(w, h, r, d));
  // a ação principal e o que está ligado têm um aro de latão na base
  if (tone !== 'nogueira' && !disabled) g.add(slab(w + 4, h + 4, 'latao', { r: r + 2, z: -d * 0.6, d: d * 0.4, b: 1.5 }));
  g.add(slab(w, h, tone, { r, d, b: Math.min(3.5, h * 0.09), off: disabled }));
}
// bolinhas de marfim incrustadas na madeira, como as da mesa
function sights(g: THREE.Group, w: number, h: number, t: number) {
  const dot = (x: number, y: number) => g.add(mesh(new THREE.OctahedronGeometry(Math.min(3.4, t * 0.2)), material('marfim'), x, y, 0));
  const across = Math.max(2, Math.round(w / 130));
  for (let i = 1; i < across; i++) for (const s of [-1, 1]) dot(-w / 2 + (w * i) / across, (s * (h - t)) / 2);
  const down = Math.max(2, Math.round(h / 130));
  for (let i = 1; i < down; i++) for (const s of [-1, 1]) dot((s * (w - t)) / 2, -h / 2 + (h * i) / down);
}
// uma mesinha: moldura de madeira em volta do pano
function table(g: THREE.Group, w: number, h: number, t: number, cloth: Token, depth: number, r: number) {
  g.add(shadow(w, h, r, depth, 0.7));
  g.add(slab(w - 4, h - 4, cloth, { r, z: -depth * 0.55, d: 2, b: 0.5 }), shade(w - t * 2, h - t * 2, { z: -depth * 0.55 + 0.1, r: Math.max(3, r - t) }));
  g.add(frame(w, h, t, 'mogno', { r, d: depth, b: Math.min(5, t * 0.3) }));
  sights(g, w, h, t);
}

const textures = new Map<string, THREE.MeshStandardMaterial>();
export function ball(mode: Mode, id: number, r: number, x = 0, y = 0, z = 0): THREE.Mesh {
  const name = `${mode}:${id}`;
  let m = textures.get(name);
  if (!m) textures.set(name, (m = new THREE.MeshStandardMaterial({ map: ballTexture(mode, id), roughness: 0.12, transparent: true })));
  const o = mesh(new THREE.SphereGeometry(r, 28, 20), m, x, y, z);
  o.rotation.set(0.12, -0.12, 0);
  return o;
}

// arrumações dos cartões do lobby: linhas de bolas, em raios de bola
const SETUPS: Record<Mode, [number, number, number][]> = (() => {
  const rack = (ids: number[], x: number) => {
    const out: [number, number, number][] = [];
    for (let row = 0, k = 0; k < ids.length; row++) for (let i = 0; i <= row && k < ids.length; i++, k++) out.push([ids[k], x + row * 1.75, (i - row / 2) * 2.02]);
    return out;
  };
  const row = (ids: number[], x: number) => ids.map((id, i): [number, number, number] => [id, x + i * 2.5, 0]);
  const reds = [1, 2, 3, 4, 5, 6];
  return {
    eightball: [[0, -6.5, 0], ...rack([1, 9, 2, 10, 8, 3, 4, 11, 5, 12], -0.5)],
    free: [[0, -6, -1.2], [1, -1.5, 1.4], [10, 1.6, -1.5], [6, 4.4, 0.9], [8, 6.8, -0.8]],
    sinuca: [[0, -8.4, 0], ...row([1, 2, 3, 4, 5, 6, 7], -5.6)],
    snooker: [[0, -6.8, 0], [20, -2.6, 0], ...rack(reds, 0), [21, 6, 0]],
    powers: [[0, -6.8, 0], ...rack(reds, 0)],
    matamata: [[0, -6.4, 0], [1, -1, 1.1], [2, 1.2, 1.1], [3, 3.4, 1.1], [4, 5.6, 1.1], [5, -1, -1.1], [6, 1.2, -1.1], [7, 3.4, -1.1], [8, 5.6, -1.1]],
  };
})();

// as palavras de um título, cada uma no lugar em que a página a pôs
function letters(g: THREE.Group, w: number, h: number, el: HTMLElement, token: Token) {
  const box = el.getBoundingClientRect();
  const size = parseFloat(getComputedStyle(el).fontSize);
  const range = document.createRange();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode())
    for (const m of node.textContent!.matchAll(/\S+/g)) {
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      const r = range.getBoundingClientRect();
      g.add(word(m[0], r.left - box.left - w / 2, h / 2 - (r.top + r.height / 2 - box.top) - size * 0.35, r.width, token));
    }
}
const written = (el: HTMLElement) => el.textContent ?? '';

export const PIECES = {
  // teclas e campos
  key: {
    press: 6,
    look: (el) => `${toneOf(el)}${off(el)}`,
    build: (g, w, h, el) => key(g, w, h, toneOf(el), off(el), Math.min(11, h * 0.28)),
  },
  select: {
    press: 5,
    build(g, w, h) {
      key(g, w, h, 'nogueira', false, Math.min(11, h * 0.28));
      const down = ICONS.down();
      down.scale.setScalar(16);
      down.position.set(w / 2 - 14, 0, 3);
      g.add(facing(down));
    },
  },
  slider: {
    live: true,
    build(g, w, h, el) {
      const input = el as HTMLInputElement;
      g.add(well(w, 9, '#0d0a07', { r: 5 }), frame(w + 4, 13, 2.5, 'latao', { r: 7, d: 5, b: 1 }));
      const fill = mesh(new THREE.CylinderGeometry(2.4, 2.4, 1, 12), glow('#f0a83c'));
      fill.rotation.z = Math.PI / 2;
      const knob = ball('matamata', 1, Math.min(10, h / 2), 0, 0, 7);
      g.add(fill, facing(knob));
      let shown = -1;
      return {
        frame() {
          const v = Number(input.value) / 100;
          if (v === shown) return false;
          shown = v;
          const x = -w / 2 + 8 + (w - 16) * v;
          knob.position.x = x;
          knob.rotation.z = -v * 6;
          fill.scale.y = Math.max(0.01, x + w / 2);
          fill.position.x = (x - w / 2) / 2;
          return true;
        },
      };
    },
  },
  field: {
    build(g, w, h) {
      g.add(well(w, h, '#0f0c09', { r: 9 }), frame(w + 6, h + 6, 4, 'latao', { r: 11, d: 8, b: 1.6 }));
    },
  },

  // madeiras
  rail: {
    build(g, w, h) {
      g.add(shadow(w, h, 12, 12), slab(w, h, 'mogno', { r: 12, d: 12, b: 3 }), well(w - 8, h - 8, '#17110c', { r: 9 }));
    },
  },
  plaque: {
    look: (el) => toneOf(el),
    build(g, w, h, el) {
      const tone = toneOf(el);
      const face = tone === 'nogueira' ? 'ebano' : tone;
      g.add(shadow(w, h, 9, 8), slab(w, h, 'latao', { r: 9, d: 8, b: 1.5 }), slab(w - 4, h - 4, face, { r: 7.5, d: 3, b: 1.5, z: 1.6 }));
    },
  },
  board: { build: (g, w, h) => table(g, w, h, Math.min(20, w * 0.055), 'feltro', 26, 20) },
  slate: {
    build(g, w, h) {
      g.add(shadow(w, h, 10, 12), slab(w - 4, h - 4, 'ebano', { r: 8, z: -5, d: 3, b: 0.5 }), shade(w - 12, h - 12, { z: -4.9 }), frame(w, h, 6, 'mogno', { r: 10, d: 12, b: 2 }));
    },
  },
  card: {
    look: (el) => el.dataset.tone ?? '',
    build: (g, w, h, el) => table(g, w, h, 12, (el.dataset.tone ?? 'feltro') as Token, 18, 14),
  },
  screen: {
    build(g, w, h) {
      g.add(shadow(w + 20, h + 20, 14, 16), frame(w + 20, h + 20, 11, 'ebano', { r: 14, d: 16, b: 4 }));
      for (const x of [-9, 9]) g.add(mesh(new THREE.SphereGeometry(3.4, 14, 10), material('latao'), w / 2 - 14 + x, -h / 2 - 5, 1));
    },
  },

  // placar
  seat: {
    look: (el) => ['turn', 'empty', 'team-1'].map((c) => is(el, c)).join(),
    build(g, w, h, el) {
      const team = is(el, 'team-1') ? 'time1' : 'time0';
      if (is(el, 'empty')) g.add(well(w, h, '#1c1510', { r: 9 }));
      else g.add(shadow(w, h, 9, 9), slab(w, h, is(el, 'turn') ? 'mogno' : 'ebano', { r: 9, d: 9, b: 2.5 }));
      if (is(el, 'turn')) g.add(frame(w + 7, h + 7, 4.5, 'latao', { r: 12, d: 11, b: 2, z: 2 }));
      const strip = slab(6, h - 12, team, { r: 3, d: 4, b: 2, x: -w / 2 + 8, z: 2.5 });
      g.add(strip);
    },
  },
  score: { build: (g, w, h) => void g.add(shadow(w, h, 5, 4), slab(w, h, 'marfim', { r: 5, d: 5, b: 1.6 })) },
  lamp: {
    look: (el) => String(is(el, 'on')),
    build(g, w, _h, el) {
      const ring = mesh(new THREE.TorusGeometry(w / 2, w * 0.13, 10, 22), material('latao'));
      g.add(facing(ring, mesh(new THREE.SphereGeometry(w * 0.42, 18, 14), glow(is(el, 'on') ? '#58d987' : '#ff5a45'))));
    },
  },
  rack: {
    build(g, w, h) {
      g.add(shadow(w, h, 11, 10), slab(w - 4, h - 4, 'verde', { r: 9, z: -6, d: 2, b: 0.5 }), frame(w, h, 5, 'mogno', { r: 11, d: 10, b: 2 }));
    },
  },
  ball: {
    look: (el) => el.dataset.ball ?? '',
    build(g, w, h, el) {
      const [mode, id] = el.dataset.ball!.split(':');
      g.add(shadow(w - 2, h - 2, w / 2, 5, 0.6), facing(ball(mode as Mode, Number(id), w / 2)));
    },
  },
  clock: {
    look: (el) => String(is(el, 'low')),
    build(g, w, h, el) {
      const low = is(el, 'low');
      g.add(shadow(w, h, h / 2, 10), slab(w, h, 'latao', { r: h / 2, d: 10, b: 2.5 }), slab(w - 7, h - 7, low ? 'rubi' : 'ebano', { r: h / 2, d: 3, b: 1.5, z: 1.5 }));
    },
  },

  // na hora de tacar
  power: {
    live: true,
    build(g, w, h, el) {
      const r = w / 2;
      g.add(shadow(w, h, r, 12), well(w - 6, h - 6, '#14100c', { r: r - 3, z: -10 }));
      const track = el.querySelector<HTMLElement>('[data-track]')!;
      const plate = h - track.offsetTop - track.offsetHeight; // a plaquinha com o número, embaixo
      const top = h / 2 - track.offsetTop;
      const room = track.offsetHeight;
      // o rastro da força: do latão ao vermelho
      const trail = slab(w * 0.36, 1, 'rubi', { r: w * 0.18, d: 2, b: 1, z: -6 });
      const cue = new THREE.Group();
      const wood = w * 0.12;
      cue.add(
        mesh(new THREE.CylinderGeometry(wood * 0.86, wood * 0.86, 5, 18), material('giz'), 0, -2.5),
        mesh(new THREE.CylinderGeometry(wood * 0.9, wood * 0.9, 11, 18), material('marfim'), 0, -10.5),
        mesh(new THREE.CylinderGeometry(wood * 0.9, wood * 1.7, h * 1.2, 18), MAPLE(), 0, -16 - h * 0.6),
      );
      // o taco sai por trás da plaquinha: o corte fica escondido nela
      const planes = [new THREE.Plane(new THREE.Vector3(0, 1, 0))];
      cue.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.material = (o.material as THREE.Material).clone();
        o.material.clippingPlanes = planes;
        o.userData.own = true;
      });
      const white = ball('eightball', 0, w * 0.24, 0, top + w * 0.08, 0);
      g.add(trail, facing(cue, white), frame(w, h, 5, 'latao', { r, d: 14, b: 2.4 }), slab(w - 2, plate, 'mogno', { r: 10, d: 10, b: 3, y: -h / 2 + plate / 2, z: 6 }));
      let shown = -1;
      return {
        frame(_age, still) {
          const v = Number(el.getAttribute('aria-valuenow')) / 100;
          planes[0].constant = -g.position.y + h / 2 - plate / 2;
          if (Math.abs(v - shown) < 0.002) return false;
          shown = shown < 0 || still ? v : shown + (v - shown) * 0.35;
          const tip = top - w * 0.2 - (room - w * 0.2) * shown;
          cue.position.set(0, tip, -2);
          const long = Math.max(4, top - tip);
          trail.geometry.dispose();
          const next = slab(w * 0.4, long, 'rubi', { r: w * 0.2, d: 2, b: 1 });
          trail.geometry = next.geometry;
          trail.position.y = top - long / 2;
          return true;
        },
      };
    },
  },
  spin: {
    live: true,
    build(g, w, h, el) {
      const r = w / 2 - 4;
      g.add(shadow(w, h, w / 2, 10), slab(w, h, 'mogno', { r: w / 2, d: 10, b: 4, z: -3 }), mesh(new THREE.TorusGeometry(w / 2 - 3, 2.4, 12, 40), material('latao')));
      const dot = mesh(new THREE.SphereGeometry(Math.max(6, w * 0.095), 20, 14), material('rubi'));
      g.add(facing(mesh(new THREE.SphereGeometry(r, 40, 28), material('marfim')), dot));
      const mark = el.querySelector<HTMLElement>('.ctl-spin-dot')!;
      let was = '';
      return {
        frame() {
          const at = `${mark.style.left}${mark.style.top}`;
          if (at === was) return false;
          was = at;
          const x = ((parseFloat(mark.style.left || '50') - 50) / 50) * (w / 2);
          const y = -((parseFloat(mark.style.top || '50') - 50) / 50) * (w / 2);
          dot.position.set(x, y, Math.sqrt(Math.max(0, r * r - x * x - y * y)) * 0.98);
          return true;
        },
      };
    },
  },
  token: {
    press: 6,
    look: (el) => `${is(el, 'on')}${off(el)}`,
    build(g, w, h, el) {
      const on = is(el, 'on');
      key(g, w, h, on ? 'giz' : 'mogno', off(el), 12);
    },
  },
  pocket: {
    press: 4,
    look: (el) => String(is(el, 'on')),
    build(g, w, h, el) {
      const r = Math.min(w, h) / 2;
      g.add(shadow(r * 2, r * 2, r, 8), well(r * 2 - 4, r * 2 - 4, is(el, 'on') ? '#3f7fd0' : '#0a0705', { r }), mesh(new THREE.TorusGeometry(r - 2.5, 3, 12, 32), material(is(el, 'on') ? 'giz' : 'latao')));
    },
  },

  // figuras e letras
  icon: {
    look: (el) => `${el.dataset.icon}${el.dataset.turn ?? ''}`,
    build(g, w, h, el) {
      const o = ICONS[el.dataset.icon as Icon]();
      o.scale.setScalar(Math.min(w, h));
      o.rotation.z = (-Number(el.dataset.turn ?? 0) * Math.PI) / 180;
      o.position.z = 4;
      g.add(facing(o));
    },
  },
  setup: {
    look: (el) => el.dataset.mode ?? '',
    build(g, w, h, el) {
      const mode = el.dataset.mode as Mode;
      const balls = SETUPS[mode];
      const half = Math.max(...balls.map(([, x]) => Math.abs(x))) + 1.2;
      const tall = Math.max(...balls.map(([, , y]) => Math.abs(y))) + 1.2;
      const r = Math.min(w / 2 / half, h / 2 / tall, 15);
      for (const [, x, y] of balls) {
        const s = shadow(r * 1.7, r * 1.7, r, r * 0.6, 0.6);
        s.position.x += x * r;
        s.position.y += y * r;
        g.add(s);
      }
      for (const [id, x, y] of balls) g.add(facing(ball(mode, id, r, x * r, y * r, 0)));
      if (mode === 'powers')
        (['giant', 'bomb', 'ice', 'double'] as const).forEach((name, i) => {
          const o = ICONS[name]();
          o.scale.setScalar(r * 1.9);
          o.position.set((-4.6 + (i % 2) * 2.1) * r, (i < 2 ? 1.1 : -1.1) * r, 4);
          g.add(facing(o));
        });
    },
  },
  letters: {
    look: (el) => `${written(el)}${getComputedStyle(el).fontSize}`,
    build(g, w, h, el) {
      // nome com emoji ou outro alfabeto fica no texto da página, que só some quando as letras saíram
      const can = canWrite(written(el));
      el.toggleAttribute('data-drawn', can);
      if (can) letters(g, w, h, el, (el.dataset.tone ?? 'latao') as Token);
    },
  },
  banner: {
    look: written,
    build(g, w, h, el) {
      const holder = new THREE.Group();
      const can = canWrite(written(el));
      el.toggleAttribute('data-drawn', can);
      if (can) letters(holder, w, h, el, (el.dataset.tone ?? 'marfim') as Token);
      g.add(shadow(w * 0.96, h * 0.5, h * 0.25, 30, 0.5), holder);
      return {
        // salta para a frente, para um instante e vai embora
        frame(age, still) {
          const t = age / 1.6;
          if (t > 1.05) return false;
          const grow = still ? 1 : t < 0.12 ? 0.3 + (t / 0.12) * 0.8 : t < 0.2 ? 1.1 - ((t - 0.12) / 0.08) * 0.1 : t < 0.86 ? 1 : Math.max(0.001, 1 - (t - 0.86) / 0.14);
          g.scale.setScalar(grow);
          holder.rotation.x = still ? 0 : Math.max(0, 0.12 - t) * 8;
          return true;
        },
      };
    },
  },
} satisfies Record<string, Piece>;

let maple: THREE.MeshStandardMaterial | undefined;
const MAPLE = () => (maple ??= new THREE.MeshStandardMaterial({ color: '#dcb47c', roughness: 0.35, transparent: true }));

export type PieceId = keyof typeof PIECES;
export const pieceOf = (id: PieceId): Piece => PIECES[id];
