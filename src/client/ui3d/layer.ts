// A interface em 3D. A página continua mandando em lugar, texto, toque e leitor de tela; esta camada acha os elementos com `data-ui`
// e desenha o corpo de cada um (pieces.ts) atrás do texto, no lugar exato.
// São dois andares: o de baixo fica atrás do texto da mesa e do lobby; o de cima, entre esse texto e as janelas e avisos.
// Um renderizador só: ele desenha um andar de cada vez e copia. Desenha apenas quando algo mudou.
import * as THREE from 'three';
import { reflections } from './materials.ts';
import { PIECES, pieceOf, type Mounted, type PieceId } from './pieces.ts';
import { DROP, veil } from './shapes.ts';

// distância do olho, em pixels: longe do meio da tela aparece também a lateral que olha para o meio
const EYE = 2400;

type Body = {
  key: string;
  el: HTMLElement;
  id: PieceId;
  look: string;
  group: THREE.Group;
  mounted: Mounted;
  // o quanto está apertado (0 a 1) ou levantado (negativo, com o mouse em cima), com mola
  press: number;
  speed: number;
  born: number;
  moved: boolean; // o texto foi empurrado junto
  seen: number;
};

class Floor {
  readonly canvas = document.createElement('canvas');
  readonly pen = this.canvas.getContext('2d')!;
  readonly scene = new THREE.Scene();
  readonly root = new THREE.Group();
  readonly bodies = new Map<string, Body>();
  veil: THREE.Mesh | null = null;
  w = 0;
  h = 0;
  dirty = true;
  constructor(name: string, environment: THREE.Texture) {
    this.canvas.className = `ui3d-${name}`;
    this.canvas.setAttribute('aria-hidden', 'true');
    this.scene.environment = environment;
    this.scene.environmentIntensity = 0.6;
    const key = new THREE.DirectionalLight('#fff0d8', 2);
    key.position.set(-0.45, 0.8, 1);
    this.scene.add(key, new THREE.HemisphereLight('#fff6e8', '#3a2414', 0.7), this.root);
  }
}

export type Layer = { wake(): void };

export function createLayer(requestFrame: (f: FrameRequestCallback) => void = (f) => void requestAnimationFrame(f)): Layer {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.localClippingEnabled = true;
  let ratio = 0;
  const environment = reflections(renderer);
  const low = new Floor('low', environment);
  const high = new Floor('high', environment);
  // o celular pode tomar a placa de vídeo de uma aba parada: na volta, o reflexo é refeito
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    low.scene.environment = high.scene.environment = reflections(renderer);
    low.dirty = high.dirty = true;
  });
  document.body.prepend(low.canvas);
  document.body.append(high.canvas);
  document.documentElement.classList.add('ui3d');
  // para a luz, o olho está bem de frente em toda a tela (senão o brilho muda conforme o lugar da peça)
  const camera = Object.assign(new THREE.Camera(), { isOrthographicCamera: true });
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  let stale = true; // a página mudou: medir de novo
  let last = 0;
  let turn = 0;
  let hover = '';
  let down = '';
  const nameOf = new WeakMap<Element, string>();

  function measure(now: number) {
    turn++;
    const lobby = document.body.classList.contains('in-lobby');
    // no lobby o andar de baixo tem a altura da página e rola junto com ela; na mesa, a da tela
    size(low, document.documentElement.clientWidth, lobby ? Math.min(document.body.offsetHeight, 6000) : innerHeight);
    size(high, innerWidth, innerHeight);
    low.canvas.classList.toggle('page', lobby);
    const count = new Map<string, number>();
    const overlay = document.querySelector('.overlay');
    if (!!overlay !== !!high.veil || (high.veil && high.veil.userData.w !== high.w + high.h)) {
      if (high.veil) drop(high, high.veil);
      high.veil = null;
      if (overlay) {
        high.veil = veil(high.w, high.h);
        high.veil.userData.w = high.w + high.h;
        high.veil.position.set(high.w / 2, -high.h / 2, -1);
        high.root.add(high.veil);
      }
      high.dirty = true;
    }
    let order = 1;
    for (const el of document.querySelectorAll<HTMLElement>('[data-ui]')) {
      const id = el.dataset.ui as PieceId;
      const floor = el.closest('.overlay, #toast, .banner') ? high : low;
      const n = count.get(id) ?? 0;
      count.set(id, n + 1);
      const key = `${id}#${n}`;
      nameOf.set(el, key);
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const piece = pieceOf(id);
      const w = Math.round(rect.width * 2) / 2;
      const h = Math.round(rect.height * 2) / 2;
      const look = `${w}|${h}|${piece.look?.(el) ?? ''}`;
      let body = floor.bodies.get(key);
      if (body && (body.look !== look || (piece.live && body.el !== el))) {
        drop(floor, body.group);
        const { press, speed, born } = body;
        body = add(floor, key, el, id, look, w, h);
        Object.assign(body, { press, speed, born });
      }
      body ??= Object.assign(add(floor, key, el, id, look, w, h), { born: now });
      body.el = el;
      body.seen = turn;
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2 + (floor === low && lobby ? scrollY : 0) - shiftOf(el);
      const g = body.group;
      if (Math.abs(g.position.x - x) > 0.05 || Math.abs(g.position.y + y) > 0.05 || g.renderOrder !== order) {
        g.position.x = x;
        g.position.y = -y;
        // os grupos de dentro (ícones, palavras) têm ordem própria no three: todos levam a do corpo
        g.traverse((o) => void (o instanceof THREE.Group && (o.renderOrder = order)));
        floor.dirty = true;
      }
      clip(body, floor === low && lobby);
      order++;
    }
    for (const floor of [low, high])
      for (const [key, body] of floor.bodies)
        if (body.seen !== turn) {
          drop(floor, body.group);
          floor.bodies.delete(key);
          floor.dirty = true;
        }
  }

  function add(floor: Floor, key: string, el: HTMLElement, id: PieceId, look: string, w: number, h: number): Body {
    const group = new THREE.Group();
    const mounted = pieceOf(id).build(group, w, h, el) ?? {};
    // cada corpo começa com a profundidade limpa: quem vem depois na página fica por cima, e dentro dele vale a profundidade
    let at = 0;
    group.traverse((o) => {
      o.frustumCulled = false;
      if (!(o instanceof THREE.Mesh)) return;
      if (!at) o.onBeforeRender = (r) => r.clearDepth();
      o.renderOrder = at++;
    });
    floor.root.add(group);
    floor.dirty = true;
    const body = { key, el, id, look, group, mounted, press: 0, speed: 0, born: 0, moved: false, seen: turn };
    floor.bodies.set(key, body);
    return body;
  }
  function drop(floor: Floor, o: THREE.Object3D) {
    o.removeFromParent();
    o.traverse((x) => {
      if (!(x instanceof THREE.Mesh) || x.userData.shared) return;
      if (x.geometry.type !== 'PlaneGeometry') x.geometry.dispose();
      if (x.userData.own || x.userData.whole) (x.material as THREE.Material).dispose();
    });
    floor.dirty = true;
  }

  // listas que rolam: o corpo não sai da janelinha delas
  const scroller = new WeakMap<HTMLElement, HTMLElement | null>();
  function clip(body: Body, page: boolean) {
    let box = scroller.get(body.el);
    if (box === undefined) {
      box = null;
      for (let p = body.el.parentElement; p && p !== document.body; p = p.parentElement)
        if (/auto|scroll/.test(getComputedStyle(p).overflowY)) {
          box = p;
          break;
        }
      scroller.set(body.el, box);
    }
    if (!box || page || box.scrollHeight <= box.clientHeight) {
      if (body.group.userData.clipped) unclip(body);
      return;
    }
    const r = box.getBoundingClientRect();
    const middle = -body.group.position.y;
    const user = body.group.userData;
    if (!user.clipped) {
      const planes = (user.clipped = [new THREE.Plane(new THREE.Vector3(0, -1, 0)), new THREE.Plane(new THREE.Vector3(0, 1, 0))]);
      body.group.traverse((o) => {
        // o fundo plano (sombra, rebaixo) não tem corte: some quando o meio passa da borda
        if (!(o instanceof THREE.Mesh) || o.userData.own) return;
        o.userData.whole = o.material;
        o.material = (o.material as THREE.Material).clone();
        o.material.clippingPlanes = planes;
      });
    }
    if (user.clipped[0].constant === -r.top && user.clipped[1].constant === r.bottom && user.middle === middle) return;
    user.clipped[0].constant = -r.top;
    user.clipped[1].constant = r.bottom;
    user.middle = middle;
    body.group.traverse((o) => void (o.userData.own && (o.visible = middle > r.top && middle < r.bottom)));
  }
  function unclip(body: Body) {
    body.group.userData.clipped = null;
    body.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.visible = true;
      if (!o.userData.whole) return;
      (o.material as THREE.Material).dispose();
      o.material = o.userData.whole;
      o.userData.whole = null;
    });
  }

  function size(floor: Floor, w: number, h: number) {
    const tall = floor === low ? Math.max(h, high.h) : Math.max(low.h, h);
    // o lobby tem a altura da página inteira: acima de 4096 pixels, celular recusa ou perde a imagem
    const next = Math.min(devicePixelRatio || 1, 2, 4096 / tall);
    if (floor.w === w && floor.h === h && next === ratio) return;
    Object.assign(floor, { w, h });
    ratio = next;
    renderer.setPixelRatio(ratio);
    renderer.setSize(Math.max(low.w, high.w), Math.max(low.h, high.h), false);
    for (const { canvas, w, h } of [low, high]) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }
    low.dirty = high.dirty = true;
  }

  function render(floor: Floor) {
    floor.dirty = false;
    const { w, h } = floor;
    const all = Math.max(low.h, high.h);
    camera.position.set(w / 2, -h / 2, 0);
    camera.updateMatrixWorld();
    // oblíqua com um pouco de perspectiva; em z = 0 um pixel é um pixel
    camera.projectionMatrix.set(2 / w, 0, 0, 0, 0, 2 / h, (2 * DROP) / h, 0, 0, 0, -1 / 700, 0, 0, 0, -1 / EYE, 1);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.setViewport(0, all - h, w, h);
    renderer.setScissor(0, all - h, w, h);
    renderer.setScissorTest(true);
    renderer.render(floor.scene, camera);
    const { width, height } = floor.canvas;
    floor.pen.clearRect(0, 0, width, height);
    floor.pen.drawImage(renderer.domElement, 0, 0, width, height, 0, 0, width, height);
  }

  function spring(body: Body, dt: number): boolean {
    const piece = pieceOf(body.id);
    const off = (body.el as HTMLButtonElement).disabled;
    const force = body.el.dataset.force; // a página de peças da IDE mostra os estados parados
    const to = !piece.press || off ? 0 : force ? Number(force) : down === body.key ? 1 : hover === body.key ? -0.28 : 0;
    if (still.matches || force) {
      body.speed = 0;
      if (body.press === to) return false;
      body.press = to;
    } else {
      if (Math.abs(to - body.press) < 0.004 && Math.abs(body.speed) < 0.05) {
        if (body.press === to) return false;
        body.press = to;
        body.speed = 0;
      }
      for (let left = dt; left > 0; left -= 1 / 240) {
        body.speed += ((to - body.press) * 900 - body.speed * 34) / 240;
        body.press += body.speed / 240;
      }
    }
    const z = -body.press * (piece.press ?? 0);
    body.group.position.z = z;
    // afundada, a lateral aparece menos
    body.group.scale.z = 1 - Math.max(0, body.press) * 0.6;
    // o texto desce junto com a frente da tecla
    const shift = Math.round(-z * DROP * 10) / 10;
    body.el.style.translate = shift ? `0 ${shift}px` : '';
    if (shift) shifts.set(body.el, shift);
    else shifts.delete(body.el);
    return true;
  }
  const shifts = new WeakMap<Element, number>();
  const shiftOf = (el: Element) => shifts.get(el) ?? 0;

  function loop(now: number) {
    requestFrame(loop);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (stale) {
      stale = false;
      measure(now);
    }
    for (const floor of [low, high]) {
      for (const body of floor.bodies.values()) {
        if (spring(body, dt)) floor.dirty = true;
        if (body.mounted.frame?.((now - body.born) / 1000, still.matches || !!body.el.dataset.force)) floor.dirty = true;
      }
      if (floor.dirty && floor.w && floor.h) render(floor);
    }
  }

  const wake = () => void (stale = true);
  new MutationObserver((list) => {
    // o empurrão do texto (translate) é desta camada: não é mudança da página
    if (list.some((m) => !(m.type === 'attributes' && m.attributeName === 'style' && shifts.has(m.target as Element)))) wake();
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'value', 'disabled', 'hidden', 'aria-pressed', 'aria-valuenow', 'data-ui', 'data-icon', 'data-tone'] });
  new ResizeObserver(wake).observe(document.body);
  for (const type of ['resize', 'scroll', 'input', 'change', 'load']) addEventListener(type, wake, { capture: true, passive: true });
  document.fonts?.ready.then(wake);

  const keyAt = (e: Event) => {
    for (let el = e.target as HTMLElement | null; el?.dataset; el = el.parentElement) if (el.dataset.ui && el.dataset.ui in PIECES && pieceOf(el.dataset.ui as PieceId).press) return nameOf.get(el) ?? '';
    return '';
  };
  const o = { capture: true, passive: true };
  addEventListener('pointerover', (e) => e.pointerType === 'mouse' && (hover = keyAt(e)), o);
  addEventListener('pointerdown', (e) => (down = keyAt(e)), o);
  for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, () => (down = ''), o);
  // teclado e Espaço: a tecla afunda e volta
  addEventListener('click', (e) => {
    if ((e as PointerEvent).pointerId > 0) return;
    const key = keyAt(e);
    for (const floor of [low, high]) floor.bodies.get(key)?.id && (floor.bodies.get(key)!.speed = 26);
  }, o);

  requestFrame(loop);
  return { wake };
}
