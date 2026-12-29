import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { carpetTexture, loadArt } from "./art";
import { BLUE, CORAL_MARKS, FIELDS, FUEL, HIGH_NOTES, NOTES, PIECES, RED, REEF_AT, SOURCE_NOTES, STAGED } from "./fields";
import { C, Kit, rad, v, type Materials, type V3 } from "./kit";
import type { Robot } from "./robots";

/**
 * A arena: as quadras de todos os anos, as peças de jogo, a luz e a câmera. Quem conta a história
 * é outro arquivo: scene.ts (a rolagem das temporadas) e match.ts (uma partida de cada vez).
 * O tempo de cada quadra é `l`: sobe perto de 0, fica de pé, e afunda a partir de 1.72.
 */
const FOV = 28;
const TAN = Math.tan(rad(FOV / 2));
/** Bolas a mais, para as jogadas e para a caçamba do Pharaoh. */
export const SPARE = { fuel: 44 + 15, cones: 1, cubes: 1, notes: 2, corals: 4 };

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => x * x * (3 - 2 * x);
export const span = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Ruído fixo por índice, para espalhar sem sortear a cada quadro. */
export const noise = (i: number, s = 1) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Peças de jogo iguais, desenhadas de uma vez. */
export class Pieces {
  mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, n: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) this.hide(i);
  }
  set(i: number, p: V3, q: THREE.Quaternion = this.q.identity(), size = 1) {
    this.mesh.setMatrixAt(i, this.m.compose(v(p), q, this.s.setScalar(size)));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  hide(i: number) {
    this.set(i, [0, 0, -5], undefined, 0);
  }
}

export const Y = new THREE.Vector3(0, 1, 0);
/** Giro que leva o eixo da peça para uma direção da quadra. */
export const toward = (d: V3) => new THREE.Quaternion().setFromUnitVectors(Y, v(d).normalize());
export const LYING = toward([0, 1, 0]);
export const SLOPED = toward([Math.cos(rad(35)), 0, Math.sin(rad(35))]);

export type Shot = { az: number; el: number; at: THREE.Vector3; box: V3 };

export async function createArena(host: HTMLElement, onLost: () => void) {
  const [art, clipped] = [await loadArt(), [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)]];
  const fine = window.matchMedia("(pointer: fine)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, fine ? 2 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.localClippingEnabled = true; // o que está abaixo do carpete não aparece
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.addEventListener("webglcontextlost", onLost);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const sun = new THREE.DirectionalLight(0xfff4e8, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(fine ? 4096 : 2048);
  sun.shadow.radius = 3;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 120);

  // Materiais
  const solid = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ clippingPlanes: clipped, side: THREE.DoubleSide, ...o });
  const mats: Materials = {
    matte: solid({ vertexColors: true, roughness: 0.72 }),
    metal: solid({ vertexColors: true, roughness: 0.42, metalness: 0.55 }),
    glass: solid({ vertexColors: true, roughness: 0.15, transparent: true, opacity: 0.2, depthWrite: false }),
    art: Object.fromEntries(
      Object.entries(art).map(([k, map]) => [k, solid({ map, roughness: 0.7, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })]),
    ),
  };

  // O tablado: chão roxo com sombra, base fina e o carpete
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ color: 0x25002f, opacity: 0.4 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.45;
  ground.receiveShadow = true;
  const slab = new THREE.Mesh(new RoundedBoxGeometry(20.6, 0.44, 11, 3, 0.08), new THREE.MeshStandardMaterial({ color: 0x3a0a48, roughness: 0.8 }));
  slab.position.y = -0.225;
  slab.castShadow = slab.receiveShadow = true;
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(20.3, 10.7), new THREE.MeshStandardMaterial({ map: carpetTexture(), color: 0x74757c, roughness: 0.95 }));
  carpet.rotation.x = -Math.PI / 2;
  carpet.receiveShadow = true;
  scene.add(ground, slab, carpet);

  // ───────────── Mureta e paredes: as mesmas o tempo todo, só mudam de medida ─────────────
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const fixed = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.55, ...o });
  const frameMat = { alu: fixed(C.alu), sheet: fixed(0x9da2aa), clear: fixed(C.clear, { transparent: true, opacity: 0.17, metalness: 0, roughness: 0.12, depthWrite: false }) };
  const strip = (mat: THREE.Material) => {
    const m = new THREE.Mesh(unit, mat);
    m.castShadow = m.receiveShadow = mat !== frameMat.clear;
    scene.add(m);
    return m;
  };
  const side = () => ({ kick: strip(frameMat.sheet), pane: strip(frameMat.clear), bar: strip(frameMat.alu) });
  const rails = [side(), side()];
  const walls = [{ ...side(), low: strip(frameMat.sheet), shelf: strip(frameMat.alu) }, { ...side(), low: strip(frameMat.sheet), shelf: strip(frameMat.alu) }];
  const posts = new THREE.InstancedMesh(unit, frameMat.alu, 2 * 9 + 2 * 4);
  const ramps = new THREE.InstancedMesh(unit, new THREE.MeshStandardMaterial({ color: 0xe9c400, roughness: 0.7 }), 2 * 6);
  for (const m of [posts, ramps]) {
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
  }
  const boxAt = new THREE.Matrix4();
  const put = (o: THREE.Object3D, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
  };
  const edges = FIELDS.map((f) => ({
    x: f.L / 2,
    z: f.W / 2,
    far: f.rails.far,
    near: f.rails.near,
    // Parede em z da cena: y cresce para o fundo
    blue: [f.W / 2 - f.wall[0], f.W / 2 - f.wall[1]],
    red: f.sym === "mirror" ? [f.W / 2 - f.wall[0], f.W / 2 - f.wall[1]] : [f.wall[1] - f.W / 2, f.wall[0] - f.W / 2],
  }));
  type Edge = (typeof edges)[number];
  const surround = (a: Edge, b: Edge, k: number) => {
    const x = mix(a.x, b.x, k);
    const z = mix(a.z, b.z, k);
    let n = 0;
    let r = 0;
    [-1, 1].forEach((s, i) => {
      // Vermelho e azul são espelhados ou girados, mas a mureta fica centrada em todos os anos
      const far = mix(a.far, b.far, k);
      const near = mix(a.near, b.near, k);
      const half = s < 0 ? far : near;
      const zz = s * (z + 0.03);
      put(rails[i].kick, 0, 0.06, zz, half * 2, 0.12, 0.03);
      put(rails[i].pane, 0, 0.3, zz, half * 2, 0.38, 0.012);
      put(rails[i].bar, 0, 0.5, zz, half * 2, 0.045, 0.045);
      for (let p = 0; p < 9; p++) posts.setMatrixAt(n++, boxAt.makeScale(0.05, 0.5, 0.05).setPosition(-half + (p * half) / 4, 0.25, zz + s * 0.02));
      for (let p = 0; p < 6; p++) ramps.setMatrixAt(r++, boxAt.makeScale(0.55, 0.035, 0.26).setPosition(-half + ((p + 0.5) * half) / 3, 0.018, zz + s * 0.2));

      const [za, zb] = s < 0 ? [mix(a.blue[0], b.blue[0], k), mix(a.blue[1], b.blue[1], k)] : [mix(a.red[0], b.red[0], k), mix(a.red[1], b.red[1], k)];
      const mid = (za + zb) / 2;
      const len = za - zb;
      const xx = s * (x + 0.04);
      const w = walls[i];
      put(w.low, xx, 0.465, mid, 0.05, 0.93, len);
      put(w.pane, xx, 1.45, mid, 0.012, 1.04, len);
      put(w.bar, xx, 1.98, mid, 0.05, 0.05, len);
      put(w.kick, xx, 0.93, mid, 0.06, 0.05, len);
      put(w.shelf, xx + s * 0.2, 0.9, mid, 0.34, 0.025, len);
      for (let p = 0; p < 4; p++) posts.setMatrixAt(n++, boxAt.makeScale(0.055, 1.98, 0.055).setPosition(xx, 0.99, za - (len * p) / 3));
    });
    posts.instanceMatrix.needsUpdate = ramps.instanceMatrix.needsUpdate = true;
  };

  // ───────────── Elementos de cada ano ─────────────
  const years = FIELDS.map((f, i) => {
    const root = new THREE.Group();
    root.position.set(-f.L / 2, 0, f.W / 2);
    scene.add(root);
    const movers: { o: THREE.Object3D; height: number; delay: number }[] = [];
    const both = (draw: (k: Kit, s: { own: number; other: number }) => void, mat: Materials) => {
      const blue = new Kit();
      draw(blue, { own: BLUE, other: RED });
      const red = new Kit(f.sym === "mirror");
      draw(red, { own: RED, other: BLUE });
      const r = red.build(mat);
      const turned = new THREE.Group();
      turned.add(r);
      if (f.sym === "mirror") {
        turned.scale.x = -1;
        turned.position.x = f.L;
      } else {
        turned.rotation.y = Math.PI;
        turned.position.set(f.L, 0, -f.W);
      }
      const pair = new THREE.Group();
      pair.add(blue.build(mat), turned);
      return pair;
    };
    for (const p of f.parts) {
      const o = both(p.draw, mats);
      root.add(o);
      movers.push({ o, height: p.height, delay: p.delay });
    }
    for (const p of f.middle ?? []) {
      const k = new Kit();
      p.draw(k, { own: BLUE, other: RED });
      const o = k.build(mats);
      root.add(o);
      movers.push({ o, height: p.height, delay: p.delay });
    }
    const paint = solid({ vertexColors: true, roughness: 0.85, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const tape = both(f.tape, { ...mats, matte: paint });
    tape.traverse((o) => (o.castShadow = false));
    root.add(tape);
    return { f, i, root, movers, paint, tape };
  });

  // Linha branca do meio, que existe em todos os anos
  const middle = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 8), new THREE.MeshStandardMaterial({ color: C.white, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  middle.rotation.x = -Math.PI / 2;
  middle.position.y = 0.003;
  middle.receiveShadow = true;
  scene.add(middle);

  // ───────────── Peças de jogo ─────────────
  const flat = (color: number, roughness = 0.65) => solid({ color, roughness });
  const coneGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.024, 0.088, 0.3, 24, 1, true).translate(0, 0.17, 0).toNonIndexed(),
    new RoundedBoxGeometry(0.21, 0.022, 0.21, 2, 0.01).translate(0, 0.011, 0),
  ]);
  const cubeGeo = new RoundedBoxGeometry(0.24, 0.24, 0.24, 5, 0.065);
  const noteGeo = new THREE.TorusGeometry(0.1525, 0.0254, 12, 36).rotateX(Math.PI / 2);
  const coralGeo = new THREE.LatheGeometry([[0.05, -0.15], [0.057, -0.15], [0.057, 0.15], [0.05, 0.15], [0.05, -0.15]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
  const add = (year: number, geo: THREE.BufferGeometry, color: number, n: number) => {
    const p = new Pieces(geo, flat(color), n);
    years[year].root.add(p.mesh);
    return p;
  };
  const other = (year: number, [x, y, z]: V3): V3 => {
    const { L, W, sym } = FIELDS[year];
    return [L - x, sym === "mirror" ? y : W - y, z];
  };
  const doubled = (year: number, spots: V3[]) => [...spots, ...spots.map((p) => other(year, p))];

  const coneAt = doubled(0, STAGED.y.slice(1, 3).map((y): V3 => [STAGED.x, y, 0]));
  const cubeAt = doubled(0, [STAGED.y[0], STAGED.y[3]].map((y): V3 => [STAGED.x, y, 0.12]));
  const noteAt = [...doubled(1, NOTES.wing), ...NOTES.middle];
  const noteStill = [...doubled(1, HIGH_NOTES), ...doubled(1, SOURCE_NOTES)];
  const markAt = doubled(2, CORAL_MARKS.map(([x, y]): V3 => [x, y, 0.15]));
  // Uma alga por face, alternando embaixo (entre L2 e L3) e em cima (entre L3 e L4)
  const algaeAt = doubled(2, Array.from({ length: 6 }, (_, i): V3 => {
    const a = rad(i * 60);
    return [REEF_AT.x + Math.cos(a) * 0.74, REEF_AT.y + Math.sin(a) * 0.74, i % 2 ? 1.42 : 1.02];
  }));
  const fuelAt = [...FUEL.pile, ...doubled(3, FUEL.side)];

  const cones = add(0, coneGeo, PIECES.cone, coneAt.length + SPARE.cones);
  const cubes = add(0, cubeGeo, PIECES.cube, cubeAt.length + SPARE.cubes);
  const notes = add(1, noteGeo, PIECES.note, noteAt.length + SPARE.notes);
  const storedNotes = add(1, noteGeo, PIECES.note, noteStill.length);
  const corals = add(2, coralGeo, PIECES.coral, markAt.length + SPARE.corals);
  const algae = add(2, new THREE.SphereGeometry(0.205, 32, 20), PIECES.algae, algaeAt.length + markAt.length);
  const fuel = add(3, new THREE.SphereGeometry(0.075, 14, 10), PIECES.fuel, fuelAt.length + SPARE.fuel);

  /** Cai do alto, quica de leve e para. */
  const falling = (k: number) => (k < 0.72 ? 2.8 * (1 - (k / 0.72) ** 2) : 0.4 * ((k - 0.72) / 0.28) * (1 - (k - 0.72) / 0.28));
  const spin = new THREE.Quaternion();

  /** Entrada e saída das peças do ano `i`. */
  const pieces = (i: number, l: number, sunk: number) => {
    const from = i ? 0.14 : -0.4;
    const rise = (n: number, total: number) => span(l, from + (0.22 * n) / total, from + (0.22 * n) / total + 0.3);
    const rain = (p: Pieces, spots: V3[], offset = 0, q?: THREE.Quaternion, depth = 0.7) =>
      spots.forEach((s, n) => {
        const k = rise(n, spots.length);
        if (k <= 0 || sunk >= 1) p.hide(offset + n);
        else p.set(offset + n, [s[0], s[1], s[2] + falling(k) - sunk * depth], q, Math.min(1, k * 5));
      });
    if (i === 0) {
      rain(cones, coneAt);
      rain(cubes, cubeAt);
    } else if (i === 1) {
      rain(notes, noteAt);
      // Estas sobem junto com o amp e a source
      const k = ease(span(l, 0.05, 0.5));
      noteStill.forEach((p, n) => {
        const high = n % (noteStill.length / 2) < 3 && n < 6;
        if (!high) spin.setFromUnitVectors(Y, new THREE.Vector3(0.35, 1, 0.5).normalize());
        else spin.identity();
        storedNotes.set(n, [p[0], p[1], p[2] - (1 - k) * 2.2 - sunk * 2.2], spin);
      });
    } else if (i === 2) {
      rain(corals, markAt);
      rain(algae, algaeAt, 0, undefined, 2);
      rain(algae, markAt.map((p): V3 => [p[0], p[1], 0.3 + 0.19]), algaeAt.length);
    } else if (i === 3) {
      rain(fuel, fuelAt, 0, undefined, 1.4);
    }
  };

  /** Desenha os elementos do ano `i` no instante `l`; devolve o quanto eles já afundaram. */
  const elements = (i: number, l: number) => {
    const { root, movers, paint, tape } = years[i];
    const start = i ? -0.12 : -0.62;
    const out = 1.72;
    root.visible = i < 4 && l > start && l < out + 0.5;
    if (!root.visible) return null;
    for (const { o, height, delay } of movers) {
      const k = ease(span(l, start + delay, start + delay + 0.42)) * (1 - ease(span(l, out + delay * 0.4, out + delay * 0.4 + 0.28)));
      o.visible = k > 0.001;
      o.position.y = -(1 - k) * height;
    }
    paint.opacity = span(l, start + 0.05, start + 0.4) * (1 - span(l, out, out + 0.25));
    tape.visible = paint.opacity > 0.01;
    const sunk = ease(span(l, out, out + 0.3));
    pieces(i, l, sunk);
    return sunk;
  };

  /** Põe o robô na quadra do ano (x, y e giro em graus). `up` 0 = escondido embaixo do carpete. */
  const station = (r: Robot, year: number, x: number, y: number, yaw: number, up = 1) => {
    const { L, W } = FIELDS[year];
    r.group.visible = up > 0.001;
    r.group.position.set(x - L / 2, -(1 - ease(up)) * r.height, W / 2 - y);
    r.group.rotation.set(0, rad(yaw), 0);
  };

  // ───────────── Câmera ─────────────
  /** O espaço livre da tela: centro (fx, fy) e tamanho (w, h), de 0 a 1. */
  const frame = { fx: 0.5, fy: 0.5, w: 0.6, h: 0.8, aspect: 1 };
  const size = { w: 1, h: 1 };
  const dir = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up3 = new THREE.Vector3();
  const corner = new THREE.Vector3();
  /** A distância em que uma caixa em volta do alvo cabe no espaço livre da tela. */
  const reach = (az: number, el: number, box: V3) => {
    dir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    right.set(Math.cos(az), 0, -Math.sin(az));
    up3.crossVectors(dir, right);
    let d = 0;
    for (let i = 0; i < 8; i++) {
      corner.set((i & 1 ? 1 : -1) * box[0], (i & 2 ? 1 : -1) * box[2], (i & 4 ? 1 : -1) * box[1]).multiplyScalar(0.5);
      const near = corner.dot(dir);
      d = Math.max(d, near + Math.abs(corner.dot(right)) / (TAN * frame.aspect * frame.w), near + Math.abs(corner.dot(up3)) / (TAN * frame.h));
    }
    return d;
  };
  const aim = new THREE.Vector3();
  /** Enquadra entre duas tomadas (k de 0 a 1), com um desvio de ângulo e de distância. */
  const look = (a: Shot, b: Shot, k: number, turn = 0, lift = 0, zoom = 1) => {
    const az = mix(a.az, b.az, k) + turn;
    const el = Math.min(rad(75), Math.max(rad(8), mix(a.el, b.el, k) + lift));
    const d = Math.exp(mix(Math.log(reach(az, el, a.box)), Math.log(reach(az, el, b.box)), k)) * zoom;
    aim.lerpVectors(a.at, b.at, k);
    camera.position.copy(dir).multiplyScalar(d).add(aim);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // A sombra acompanha o enquadramento: de perto, fica mais nítida
    const s = Math.min(12.5, Math.max(4, d * 0.42));
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 40 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.copy(aim);
    sun.position.copy(aim).add(corner.set(-7, 15, 6));
  };
  /** Ponto da quadra do ano (x, y, z) na cena. */
  const spot = (year: number, [x, y, z]: V3) => new THREE.Vector3(x - FIELDS[year].L / 2, z, FIELDS[year].W / 2 - y);
  const p = new THREE.Vector3();
  /** Leva uma etiqueta em HTML para cima de um ponto da cena. */
  const pin = (el: HTMLElement, at: THREE.Vector3) => {
    p.copy(at).project(camera);
    el.style.transform = `translate(${((p.x + 1) / 2) * size.w}px, ${((1 - p.y) / 2) * size.h}px)`;
  };

  /** Mantém o tamanho em dia. `layout` escolhe onde a quadra cabe na tela; `draw` redesenha. */
  let ro: ResizeObserver | undefined;
  const watch = (layout: (w: number, h: number) => void, draw: () => void) => {
    ro = new ResizeObserver(() => {
      const { width: w, height: h } = host.getBoundingClientRect();
      if (!w || !h) return;
      size.w = w;
      size.h = h;
      renderer.setSize(w, h, false);
      layout(w, h);
      frame.aspect = camera.aspect = w / h;
      camera.setViewOffset(w, h, (0.5 - frame.fx) * w, (0.5 - frame.fy) * h, w, h);
      draw();
    });
    ro.observe(host);
  };

  const dispose = () => {
    ro?.disconnect();
    renderer.domElement.removeEventListener("webglcontextlost", onLost);
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    Object.values(art).forEach((t) => t.dispose());
    scene.environment?.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };

  return {
    renderer, scene, camera, art, mats, clipped, solid, fine, years, edges, surround, elements, station, frame, look, spot, pin, watch, dispose, spin,
    items: { cones, cubes, notes, corals, algae, fuel, coneAt, cubeAt, noteAt, markAt, algaeAt, fuelAt },
  };
}
export type Arena = Awaited<ReturnType<typeof createArena>>;
