import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Peças simples para modelar as quadras em metros, nas coordenadas oficiais da FRC:
 * x ao longo da quadra (0 = parede azul), y na largura, z para cima.
 * Tudo que tem o mesmo material vira uma malha só, para a cena ficar leve.
 */
export type V3 = [number, number, number];
export type Look = "matte" | "metal" | "glass";
export type Materials = Record<Look, THREE.Material> & { art: Record<string, THREE.Material> };

export const v = (p: V3) => new THREE.Vector3(p[0], p[2], -p[1]);
export const rad = THREE.MathUtils.degToRad;

export const C = {
  alu: 0xb9bec6,
  steel: 0x8b9099,
  sheet: 0xd4d7dc,
  white: 0xf2f2f0,
  black: 0x17181b,
  dark: 0x2b2d33,
  clear: 0xe6edf5,
};

const UP = new THREE.Vector3(0, 1, 0);

/** Matriz que leva o eixo X de um objeto para o segmento a→b. */
function along(a: THREE.Vector3, b: THREE.Vector3) {
  const x = b.clone().sub(a).normalize();
  const z = x.clone().cross(Math.abs(x.y) > 0.999 ? new THREE.Vector3(0, 0, 1) : UP).normalize();
  const y = z.clone().cross(x);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(a.clone().add(b).multiplyScalar(0.5));
}

export class Kit {
  private parts = new Map<string, THREE.BufferGeometry[]>();
  private frame = new THREE.Matrix4();
  /** Quando a quadra vermelha é o espelho da azul, as artes precisam ser desviradas. */
  constructor(private mirrored = false) {}

  private push(key: string, geo: THREE.BufferGeometry, m: THREE.Matrix4 | null, color?: number) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (color === undefined) {
      for (const n of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(n)) g.deleteAttribute(n);
    } else {
      g.deleteAttribute("uv");
      const c = new THREE.Color(color);
      const n = g.attributes.position.count;
      const data = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(data, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(data, 3));
    }
    if (m) g.applyMatrix4(m);
    g.applyMatrix4(this.frame);
    const list = this.parts.get(key) ?? [];
    list.push(g);
    this.parts.set(key, list);
  }

  /** Desenha dentro de um referencial próprio: origem em (x, y) e x virado para `yaw` graus. */
  at(x: number, y: number, yaw: number, draw: () => void, z = 0) {
    const old = this.frame;
    this.frame = old.clone().multiply(new THREE.Matrix4().makeRotationY(rad(yaw)).setPosition(x, z, -y));
    draw();
    this.frame = old;
  }

  /** Caixa pelo centro e pelo tamanho em x, y e z. */
  box(c: V3, s: V3, color: number, look: Look = "matte") {
    this.push(look, new THREE.BoxGeometry(s[0], s[2], s[1]), new THREE.Matrix4().setPosition(v(c)), color);
  }

  /** Perfil retangular de a até b. */
  bar(a: V3, b: V3, w: number, color: number, look: Look = "matte", h = w) {
    const [p, q] = [v(a), v(b)];
    this.push(look, new THREE.BoxGeometry(p.distanceTo(q), h, w), along(p, q), color);
  }

  /** Cano de a até b. */
  pipe(a: V3, b: V3, r: number, color: number, look: Look = "matte", sides = 10) {
    const [p, q] = [v(a), v(b)];
    const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), sides).rotateZ(Math.PI / 2);
    this.push(look, g, along(p, q), color);
  }

  /** Cano dobrado, com as juntas arredondadas. */
  bent(points: V3[], r: number, color: number, look: Look = "matte") {
    points.slice(1).forEach((p, i) => {
      this.pipe(points[i], p, r, color, look);
      if (i < points.length - 1) this.push(look, new THREE.SphereGeometry(r, 10, 8), new THREE.Matrix4().setPosition(v(p)), color);
    });
  }

  ball(c: V3, r: number, color: number, look: Look = "matte") {
    this.push(look, new THREE.SphereGeometry(r, 16, 12), new THREE.Matrix4().setPosition(v(c)), color);
  }

  /** Corrente entre dois pontos, com barriga até a altura `low`. */
  chain(a: V3, b: V3, low: number, color: number = C.sheet) {
    const mid = (a[2] + b[2]) / 2;
    const pts = Array.from({ length: 21 }, (_, i) => {
      const t = i / 20;
      return v([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, mid - (mid - low) * 4 * t * (1 - t)]);
    });
    this.push("metal", new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.013, 5), null, color);
  }

  /** Chapa plana pelos cantos, em ordem. */
  panel(points: V3[], color: number, look: Look = "matte") {
    const p = points.map(v);
    const pos: number[] = [];
    for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) pos.push(q.x, q.y, q.z);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    this.push(look, g, null, color);
  }

  /** Volume de base poligonal (x, y), de z0 a z1. `top` encolhe o topo. */
  prism(base: [number, number][], z0: number, z1: number, color: number, look: Look = "matte", top = base) {
    this.panel(top.map(([x, y]) => [x, y, z1]), color, look);
    base.forEach(([x, y], i) => {
      const j = (i + 1) % base.length;
      this.panel([[x, y, z0], [...base[j], z0], [...top[j], z1], [...top[i], z1]], color, look);
    });
  }

  /** Treliça quadrada de alumínio, como a dos palcos. */
  truss(a: V3, b: V3, size: number) {
    const [p, q] = [v(a), v(b)];
    const len = p.distanceTo(q);
    const m = along(p, q);
    const h = size / 2;
    const corners = [[h, h], [h, -h], [-h, -h], [-h, h]];
    const rod = (from: THREE.Vector3, to: THREE.Vector3, r: number) => {
      const g = new THREE.CylinderGeometry(r, r, from.distanceTo(to), 6).rotateZ(Math.PI / 2);
      this.push("metal", g.applyMatrix4(along(from, to)), m, C.alu);
    };
    const n = Math.max(2, Math.round(len / size));
    corners.forEach(([y, z], i) => {
      const [y2, z2] = corners[(i + 1) % 4];
      rod(new THREE.Vector3(-len / 2, y, z), new THREE.Vector3(len / 2, y, z), 0.022);
      for (let k = 0; k < n; k++) {
        const x0 = -len / 2 + (len * k) / n;
        const x1 = x0 + len / n;
        const flip = k % 2 === 0;
        rod(new THREE.Vector3(x0, flip ? y : y2, flip ? z : z2), new THREE.Vector3(x1, flip ? y2 : y, flip ? z2 : z), 0.011);
      }
      for (const x of [-len / 2, len / 2]) rod(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y2, z2), 0.022);
    });
  }

  /** Tela de arame num plano vertical, de (x0,y0) a (x1,y1). */
  mesh(a: [number, number], b: [number, number], z0: number, z1: number, step = 0.16, color: number = C.dark) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.round(len / step);
    const on = (t: number, z: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z];
    for (let i = 1; i < n; i++) this.pipe(on(i / n, z0), on(i / n, z1), 0.005, color, "matte", 4);
    const rows = Math.round((z1 - z0) / step);
    for (let i = 1; i < rows; i++) this.pipe(on(0, z0 + ((z1 - z0) * i) / rows), on(1, z0 + ((z1 - z0) * i) / rows), 0.005, color, "matte", 4);
  }

  /** Arte plana virada para `yaw`; pitch 90 = deitada no chão, com o pé da letra para `yaw`. */
  art(name: string, c: V3, w: number, h: number, yaw: number, pitch = 0) {
    const g = new THREE.PlaneGeometry(w, h);
    if (this.mirrored) {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    }
    const m = new THREE.Matrix4().makeRotationY(rad(yaw + 90)).multiply(new THREE.Matrix4().makeRotationX(-rad(pitch)));
    this.push(`art:${name}`, g, m.setPosition(v(c)));
  }

  tag(c: V3, yaw: number, size = 0.24, pitch = 0) {
    this.art("tag", c, size, size, yaw, pitch);
  }

  build(mats: Materials) {
    const group = new THREE.Group();
    for (const [key, list] of this.parts) {
      const mat = key.startsWith("art:") ? mats.art[key.slice(4)] : mats[key as Look];
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      list.forEach((g) => g.dispose());
      mesh.castShadow = key !== "glass";
      mesh.receiveShadow = key !== "glass";
      mesh.renderOrder = key === "glass" ? 2 : 0;
      group.add(mesh);
    }
    return group;
  }
}
