// Formas da interface 3D, em pixels da tela. A frente de tudo fica em z = 0, no lugar exato do elemento da página, e o corpo vai para trás.
import * as THREE from 'three';
import { material, type Token } from './materials.ts';
import letters from './letters.json';

// quanto o fundo de cada corpo desce na tela por pixel de profundidade: a gente vê a lateral de baixo
export const DROP = 0.62;
// bolas e figuras ficam de frente, sem essa inclinação, que as deixaria ovais
export function facing(...parts: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.matrixAutoUpdate = false;
  g.matrix.set(1, 0, 0, 0, 0, 1, -DROP, 0, 0, 0, 1, 0, 0, 0, 0, 1);
  g.add(...parts);
  return g;
}

type Ring = [inset: number, z: number, side: number, front: number]; // quanto entra na borda, profundidade e para onde olha

// contorno de um retângulo de cantos redondos, com a direção de fora em cada ponto
function outline(w: number, h: number, r: number, inset: number): [number, number, number, number][] {
  const points: [number, number, number, number][] = [];
  const seg = r > 14 ? 8 : 5;
  const a = Math.max(0, r - inset);
  const [cx, cy] = [w / 2 - Math.max(r, inset), h / 2 - Math.max(r, inset)];
  for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const)
    for (let i = 0; i <= seg; i++) {
      const t = ((from + i / seg) * Math.PI) / 2;
      points.push([sx * cx + Math.cos(t) * a, sy * cy + Math.sin(t) * a, Math.cos(t), Math.sin(t)]);
    }
  return points;
}

function rings(w: number, h: number, r: number, list: Ring[], cap: boolean): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  let n = 0;
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    position.push(x, y, z);
    normal.push(nx, ny, nz);
    uv.push((x + z) / 512, (y + z) / 512);
    // a luz cai de cima: a frente clareia no alto e escurece embaixo, e o corpo fica na sombra
    const light = (1.12 - 0.3 * (0.5 - y / h)) * (1 + Math.max(-0.45, z / 40));
    color.push(light, light, light);
  };
  list.forEach(([inset, z, side, front], k) => {
    const points = outline(w, h, r, inset);
    n = points.length;
    for (const [x, y, nx, ny] of points) put(x, y, z, nx * side, ny * side, front);
    if (k)
      for (let i = 0; i < n; i++) {
        const [a, b] = [(k - 1) * n + i, (k - 1) * n + ((i + 1) % n)];
        index.push(a, a + n, b, b, a + n, b + n);
      }
  });
  if (cap) {
    const first = position.length / 3;
    const [inset, z] = list[0];
    put(0, 0, z, 0, 0, 1);
    for (const [x, y] of outline(w, h, r, inset)) put(x, y, z, 0, 0, 1);
    for (let i = 0; i < n; i++) index.push(first, first + 1 + i, first + 1 + ((i + 1) % n));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  return g;
}

const S = Math.SQRT1_2;
export type Box = { x?: number; y?: number; z?: number; r?: number; d?: number; b?: number; off?: boolean };

// os materiais das formas têm a cor dos vértices; os dos modelos (icons.ts) não
const shaded = new Map<THREE.Material, THREE.MeshStandardMaterial>();
export function shadedOf(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let s = shaded.get(m);
  if (!s) {
    s = m.clone();
    s.vertexColors = true;
    shaded.set(m, s);
  }
  return s;
}
export function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  return o;
}

// bloco com a quina arredondada: tecla, placa, bandeja
export function slab(w: number, h: number, token: Token, { x = 0, y = 0, z = 0, r = 8, d = 10, b = 2.5, off = false }: Box = {}): THREE.Mesh {
  r = Math.min(r, w / 2, h / 2);
  b = Math.min(b, r || b, d);
  const list: Ring[] = [[b, 0, 0, 1], [b * (1 - S), -b * (1 - S), S, S], [0, -b, 1, 0], [0, -d, 1, 0]];
  return mesh(rings(w, h, r, list, true), shadedOf(material(token, off)), x, y, z);
}
// moldura: por fora como o bloco, e aberta no meio
export function frame(w: number, h: number, t: number, token: Token, { x = 0, y = 0, z = 0, r = 10, d = 14, b = 3, off = false }: Box = {}): THREE.Mesh {
  r = Math.min(r, w / 2, h / 2);
  b = Math.min(b, t / 2);
  const list: Ring[] = [[0, -d, 1, 0], [0, -b, 1, 0], [b * (1 - S), -b * (1 - S), S, S], [b, 0, 0, 1], [t - b, 0, 0, 1], [t - b * (1 - S), -b * (1 - S), -S, S], [t, -b, -1, 0], [t, -d, -1, 0]];
  const g = rings(w, h, r, list, false);
  g.index!.array.reverse(); // os anéis vão de fora para dentro: a face vira
  return mesh(g, shadedOf(material(token, off)), x, y, z);
}

const BOX = `
varying vec2 vP; uniform vec2 uSize; uniform float uRadius, uBlur, uAlpha; uniform vec3 uColor;
float box(vec2 p, vec2 s, float r) { vec2 q = abs(p) - s * .5 + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }`;
const VERTEX = `varying vec2 vP; uniform vec2 uQuad; void main() { vP = position.xy * uQuad; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * uQuad, position.z, 1.); }`;
const quad = new THREE.PlaneGeometry();
function flat(fragment: string, w: number, h: number, pad: number, uniforms: Record<string, THREE.IUniform>): THREE.Mesh {
  const m = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: BOX + fragment, transparent: true, depthWrite: false, depthTest: false, uniforms: { uSize: { value: new THREE.Vector2(w, h) }, uQuad: { value: new THREE.Vector2(w + pad * 2, h + pad * 2) }, ...uniforms } });
  const o = new THREE.Mesh(quad, m);
  o.userData.own = true; // material só dela: some junto
  return o;
}
// sombra que o corpo deixa no que está atrás
export function shadow(w: number, h: number, r: number, depth: number, alpha = 0.55): THREE.Mesh {
  const blur = 4 + depth * 0.8;
  const o = flat(`void main() { float d = box(vP, uSize, uRadius); gl_FragColor = vec4(0., 0., 0., uAlpha * (1. - smoothstep(-uBlur * .5, uBlur, d))); }`, w, h, blur, { uRadius: { value: Math.min(r, w / 2, h / 2) }, uBlur: { value: blur }, uAlpha: { value: alpha }, uColor: { value: new THREE.Color() } });
  o.position.set(depth * 0.15, -depth * 0.45, -depth);
  return o;
}
// rebaixo: fundo escuro com a sombra da borda de cima
export function well(w: number, h: number, color: string, { x = 0, y = 0, z = 0, r = 8 }: Box = {}): THREE.Mesh {
  const o = flat(
    `void main() { float d = box(vP, uSize, uRadius); float in1 = box(vP - vec2(1.5, -uBlur * .55), uSize, uRadius);
     vec3 c = uColor * (.42 + .58 * smoothstep(0., uBlur, -in1)) * (.92 + .16 * (.5 - vP.y / uSize.y));
     gl_FragColor = vec4(c, uAlpha * (1. - smoothstep(-.6, .6, d))); }`,
    w, h, 1, { uRadius: { value: Math.min(r, w / 2, h / 2) }, uBlur: { value: 9 }, uAlpha: { value: 1 }, uColor: { value: new THREE.Color(color).convertLinearToSRGB() } },
  );
  o.position.set(x, y, z);
  return o;
}
// sombra que uma moldura deixa no fundo dela
export function shade(w: number, h: number, { x = 0, y = 0, z = 0, r = 4 }: Box = {}): THREE.Mesh {
  const o = flat(`void main() { float d = box(vP - vec2(uBlur * .15, -uBlur * .35), uSize, uRadius); gl_FragColor = vec4(0., 0., 0., uAlpha * smoothstep(-uBlur, 0., d) + .25 * (.5 - vP.y / uSize.y)); }`, w, h, 0, { uRadius: { value: r }, uBlur: { value: 26 }, uAlpha: { value: 0.6 }, uColor: { value: new THREE.Color() } });
  o.position.set(x, y, z);
  return o;
}
// véu escuro atrás das janelas
export const veil = (w: number, h: number): THREE.Mesh => flat(`void main() { gl_FragColor = vec4(.03, .022, .014, uAlpha); }`, w, h, 0, { uAlpha: { value: 0.72 } });

// letras de verdade, com volume. Os contornos vêm da IBM Plex Sans 600 (SIL OFL 1.1, letters-OFL.txt), só os caracteres do português
const outlines = letters as unknown as Record<string, [number, string]>;
const cut = new Map<string, THREE.BufferGeometry>();
function glyph(c: string): THREE.BufferGeometry {
  let g = cut.get(c);
  if (g) return g;
  const path = new THREE.ShapePath();
  for (const [, op, args] of outlines[c][1].matchAll(/([MLCQ])([^MLCQ]*)/g)) {
    const n = args.split(' ').map((v) => Number(v) / 1000);
    if (op === 'M') path.moveTo(n[0], n[1]);
    else if (op === 'L') path.lineTo(n[0], n[1]);
    else if (op === 'Q') path.quadraticCurveTo(n[0], n[1], n[2], n[3]);
    else path.bezierCurveTo(n[0], n[1], n[2], n[3], n[4], n[5]);
  }
  g = new THREE.ExtrudeGeometry(path.toShapes(), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.014, bevelOffset: -0.006, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -0.162);
  cut.set(c, g);
  return g;
}
export const canWrite = (text: string): boolean => [...text].every((c) => c === ' ' || c in outlines);
const advance = (c: string) => (c === ' ' ? 0.25 : outlines[c][0] / 1000);
// uma palavra com `width` pixels de largura, da esquerda para a direita, com a base das letras em y
export function word(text: string, x: number, y: number, width: number, token: Token, z = 0): THREE.Group {
  const group = new THREE.Group();
  const size = width / [...text].reduce((sum, c) => sum + advance(c), 0);
  let at = 0;
  for (const c of text) {
    if (c !== ' ') {
      const m = mesh(glyph(c), material(token), at * size, 0, 0);
      m.scale.setScalar(size);
      m.userData.shared = true;
      group.add(m);
    }
    at += advance(c);
  }
  group.position.set(x, y, z);
  return group;
}
export const wordWidth = (text: string, size: number): number => [...text].reduce((sum, c) => sum + advance(c), 0) * size;
