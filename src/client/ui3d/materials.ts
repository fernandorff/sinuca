// As cores e os materiais da interface 3D: coisas de bar de sinuca (madeira, feltro, latão, giz, marfim).
import * as THREE from 'three';

export const TOKENS = {
  mogno: '#7a3f20', // molduras e bandejas, como a madeira da mesa
  nogueira: '#4b2d1c', // teclas comuns
  ebano: '#1b1511', // fundo das placas
  verde: '#27965f', // ação principal, mais claro que o pano em volta
  feltro: '#1a7049', // fundo das janelas e pano da bola 8 e do snooker
  azul: '#1d4f86', // pano da mesa livre e avisos de quem quer entrar
  vinho: '#76222d', // pano da sinuca brasileira e do mata-mata
  roxo: '#47307c', // pano do snooker com poderes
  latao: '#e2ab45', // frisos, vez de jogar e letras
  marfim: '#f1e8d2', // placar e bola do efeito
  giz: '#4f92e6', // ligado
  rubi: '#c4382b', // expulsar, falta, tempo acabando
  time0: '#e8b44a',
  time1: '#6fa8e8',
} as const;
export type Token = keyof typeof TOKENS;

// o que o latão e as bolas refletem: luz quente em cima e na frente, madeira embaixo e duas luminárias compridas
export function reflections(renderer: THREE.WebGLRenderer): THREE.Texture {
  const bar = new THREE.Scene();
  const walls = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vD; void main() { vec3 c = mix(vec3(.36, .22, .12), vec3(1., .88, .68), smoothstep(-.3, .9, vD.y)); c += vec3(1.9, 1.6, 1.1) * pow(max(dot(vD, normalize(vec3(-.12, .2, 1.))), 0.), 3.); gl_FragColor = vec4(mix(c, vec3(.4, .22, .09), smoothstep(-.35, -.8, vD.y)), 1.); }',
  });
  bar.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), walls));
  for (const [x, y, z, w, h] of [[-4, 6, 5, 5, 1.2], [5, 3, 6, 1, 3.4]]) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7.6, 5.4), side: THREE.DoubleSide }));
    lamp.position.set(x, y, z);
    lamp.lookAt(0, 0, 0);
    bar.add(lamp);
  }
  return new THREE.PMREMGenerator(renderer).fromScene(bar, 0.02).texture;
}

function picture(size: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// veios claros e escuros sobre branco: a cor vem do material
const wood = () =>
  picture(512, (g) => {
    g.fillStyle = '#e9e2da';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const y = Math.random() * 512;
      const sway = 3 + Math.random() * 7;
      g.strokeStyle = Math.random() < 0.6 ? `rgba(40,16,4,${0.05 + Math.random() * 0.16})` : `rgba(255,240,220,${0.05 + Math.random() * 0.2})`;
      g.lineWidth = 0.6 + Math.random() * 2.2;
      g.beginPath();
      // começa e acaba na mesma altura: a textura se repete sem emenda
      g.moveTo(0, y);
      g.bezierCurveTo(170, y + sway, 340, y - sway, 512, y);
      g.stroke();
    }
  });
// fios curtos do pano
const cloth = () =>
  picture(256, (g) => {
    g.fillStyle = '#e4e4e4';
    g.fillRect(0, 0, 256, 256);
    g.lineWidth = 0.7;
    for (let i = 0; i < 14000; i++) {
      const [x, y, a] = [Math.random() * 256, Math.random() * 256, Math.random() * Math.PI];
      g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.13)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3);
      g.stroke();
    }
  });

type Look = { map?: 'wood' | 'felt'; roughness: number; metalness?: number };
const LOOK: Record<Token, Look> = {
  mogno: { map: 'wood', roughness: 0.42 },
  nogueira: { map: 'wood', roughness: 0.46 },
  ebano: { map: 'wood', roughness: 0.6 },
  feltro: { map: 'felt', roughness: 0.95 },
  verde: { map: 'felt', roughness: 0.95 },
  azul: { map: 'felt', roughness: 0.95 },
  vinho: { map: 'felt', roughness: 0.95 },
  roxo: { map: 'felt', roughness: 0.95 },
  latao: { roughness: 0.28, metalness: 1 },
  marfim: { roughness: 0.22 },
  giz: { map: 'felt', roughness: 0.85 },
  rubi: { roughness: 0.25 },
  time0: { roughness: 0.3 },
  time1: { roughness: 0.3 },
};
const maps: { wood?: THREE.Texture; felt?: THREE.Texture } = {};
const made = new Map<string, THREE.MeshStandardMaterial>();

// tudo transparente para o three desenhar na ordem dos elementos da página, um por cima do outro (layer.ts)
export function paint(color: string, look: Look, key = color): THREE.MeshStandardMaterial {
  let m = made.get(key);
  if (!m) {
    const map = look.map && (maps[look.map] ??= look.map === 'wood' ? wood() : cloth());
    m = new THREE.MeshStandardMaterial({ color, roughness: look.roughness, metalness: look.metalness ?? 0, transparent: true, ...(map ? { map } : {}) });
    made.set(key, m);
  }
  return m;
}
// `off`: desligado, mais apagado
export function material(token: Token, off = false): THREE.MeshStandardMaterial {
  const color = off ? '#' + new THREE.Color(TOKENS[token]).lerp(new THREE.Color('#2a241e'), 0.6).getHexString() : TOKENS[token];
  return paint(color, off ? { ...LOOK[token], metalness: 0, roughness: 0.8 } : LOOK[token], token + off);
}
export const glow = (color: string) => {
  const key = 'luz' + color;
  let m = made.get(key);
  if (!m) made.set(key, (m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.3, transparent: true })));
  return m;
};
