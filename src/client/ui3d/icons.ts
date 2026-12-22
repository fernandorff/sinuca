// Os ícones da interface em 3D: modelos simples numa caixa de 1 × 1 × 1, com o meio em zero.
import * as THREE from 'three';
import { glow, material, paint, type Token } from './materials.ts';

type V = [number, number, number];
const put = (g: THREE.Group, geometry: THREE.BufferGeometry, m: THREE.Material, at: V = [0, 0, 0], turn: V = [0, 0, 0]) => {
  const o = new THREE.Mesh(geometry, m);
  o.position.set(...at);
  o.rotation.set(...turn);
  g.add(o);
  return o;
};
const solid = (points: [number, number][], depth: number) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelOffset: -0.03, bevelSegments: 2 });
  return g.translate(0, 0, -depth / 2);
};
const Q = Math.PI / 2;
const model = (build: (g: THREE.Group) => void, turn: V = [-0.25, -0.4, 0]) => () => {
  const g = new THREE.Group();
  build(g);
  const holder = new THREE.Group();
  g.rotation.set(...turn);
  holder.add(g);
  return holder;
};
const star = (n: number, out: number, inner: number, from = Q): [number, number][] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = from + (i * Math.PI) / n;
    const r = i % 2 ? inner : out;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
const arrow: [number, number][] = [[-0.1, -0.44], [0.1, -0.44], [0.1, 0.02], [0.32, 0.02], [0, 0.46], [-0.32, 0.02], [-0.1, 0.02]];
const speaker = (g: THREE.Group) => {
  put(g, new THREE.BoxGeometry(0.2, 0.3, 0.26), material('latao'), [-0.34, 0, 0]);
  put(g, new THREE.CylinderGeometry(0.4, 0.13, 0.3, 24), material('latao'), [-0.12, 0, 0], [0, 0, -Q]);
};
const triangle: [number, number][] = [[-0.32, -0.42], [0.42, 0], [-0.32, 0.42]];

export const ICONS = {
  sound: model((g) => {
    speaker(g);
    for (const r of [0.17, 0.34]) put(g, new THREE.TorusGeometry(r, 0.045, 8, 16, 1.7), glow('#ffe2a0'), [0.12, 0, 0], [0, 0, -0.85]);
  }),
  muted: model((g) => {
    speaker(g);
    for (const a of [0.8, -0.8]) put(g, new THREE.CapsuleGeometry(0.05, 0.36, 4, 10), material('rubi'), [0.3, 0, 0.05], [0, 0, a]);
  }),
  play: model((g) => put(g, solid(triangle, 0.22), material('rubi'))),
  skip: model((g) => {
    for (const x of [-0.24, 0.12]) put(g, solid([[-0.18, -0.34], [0.2, 0], [-0.18, 0.34]], 0.2), material('marfim'), [x, 0, 0]);
    put(g, new THREE.BoxGeometry(0.12, 0.66, 0.24), material('marfim'), [0.4, 0, 0]);
  }),
  clock: model((g) => {
    put(g, new THREE.CylinderGeometry(0.42, 0.42, 0.2, 32), material('latao'), [0, -0.04, 0], [Q, 0, 0]);
    put(g, new THREE.CylinderGeometry(0.34, 0.34, 0.02, 32), material('marfim'), [0, -0.04, 0.11], [Q, 0, 0]);
    put(g, new THREE.CylinderGeometry(0.07, 0.07, 0.12, 12), material('latao'), [0, 0.44, 0]);
    put(g, new THREE.BoxGeometry(0.05, 0.26, 0.04), material('ebano'), [0, 0.06, 0.14]);
    put(g, new THREE.BoxGeometry(0.2, 0.05, 0.04), material('ebano'), [0.08, -0.04, 0.14]);
  }),
  giant: model((g) => {
    put(g, new THREE.TorusGeometry(0.36, 0.11, 14, 32), material('latao'));
    put(g, new THREE.CircleGeometry(0.3, 32), paint('#070504', { roughness: 1 }), [0, 0, -0.05]);
  }, [-0.55, -0.2, 0]),
  bomb: model((g) => {
    put(g, new THREE.SphereGeometry(0.36, 28, 20), paint('#26242b', { roughness: 0.22 }), [-0.05, -0.1, 0]);
    put(g, new THREE.CylinderGeometry(0.11, 0.11, 0.12, 14), material('latao'), [0.15, 0.22, 0.02], [0, 0, -0.65]);
    put(g, new THREE.TorusGeometry(0.13, 0.028, 8, 12, 1.8), material('marfim'), [0.3, 0.25, 0.02], [0, 0, 1.2]);
    put(g, new THREE.IcosahedronGeometry(0.11), glow('#ff9a3c'), [0.41, 0.36, 0.02]);
  }, [0.1, -0.2, 0]),
  ice: model((g) => {
    put(g, new THREE.BoxGeometry(0.58, 0.58, 0.58), paint('#9fdcff', { roughness: 0.08, metalness: 0.15 }));
    put(g, new THREE.BoxGeometry(0.6, 0.1, 0.1), paint('#e6f7ff', { roughness: 0.2 }), [0, 0.25, 0.26]);
  }, [0.5, 0.7, 0]),
  double: model((g) => {
    put(g, solid(star(5, 0.34, 0.15), 0.12), material('latao'), [-0.12, -0.08, 0]);
    put(g, solid(star(5, 0.22, 0.1), 0.12), material('latao'), [0.26, 0.24, 0.1]);
  }),
  bolt: model((g) => put(g, solid([[0.1, 0.48], [-0.3, -0.08], [-0.04, -0.08], [-0.12, -0.48], [0.3, 0.1], [0.04, 0.1]], 0.16), glow('#ffcf4a'))),
  arrow: model((g) => put(g, solid(arrow, 0.18), material('marfim')), [-0.2, -0.25, 0]),
  down: model((g) => put(g, new THREE.ConeGeometry(0.4, 0.55, 4), material('marfim'), [0, 0, 0], [Math.PI, Math.PI / 4, 0]), [-0.3, 0, 0]),
  // duas folhas
  copy: model((g) => {
    put(g, new THREE.BoxGeometry(0.52, 0.66, 0.08), material('latao'), [0.14, 0.13, -0.12]);
    put(g, new THREE.BoxGeometry(0.52, 0.66, 0.08), material('marfim'), [-0.12, -0.12, 0.08]);
    for (const y of [0.04, -0.12, -0.28]) put(g, new THREE.BoxGeometry(0.34, 0.055, 0.02), material('ebano'), [-0.12, y, 0.13]);
  }),
  trophy: model((g) => {
    const cup = [[0, -0.12], [0.1, -0.1], [0.24, 0.06], [0.3, 0.42], [0.26, 0.42], [0.2, 0.08], [0, -0.04]].map(([x, y]) => new THREE.Vector2(x, y));
    put(g, new THREE.LatheGeometry(cup, 28), material('latao'));
    put(g, new THREE.CylinderGeometry(0.05, 0.08, 0.2, 14), material('latao'), [0, -0.2, 0]);
    put(g, new THREE.CylinderGeometry(0.24, 0.27, 0.16, 24), material('ebano'), [0, -0.38, 0]);
    for (const s of [-1, 1]) put(g, new THREE.TorusGeometry(0.13, 0.032, 8, 16), material('latao'), [s * 0.33, 0.22, 0]);
  }, [0.25, -0.3, 0]),
} satisfies Record<string, () => THREE.Group>;
export type Icon = keyof typeof ICONS;
export type { Token };
