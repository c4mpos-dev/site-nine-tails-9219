import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { carpetTexture, loadArt } from "./art";
import { BLUE, BRANCH, CORAL_MARKS, FIELDS, FUEL, HIGH_NOTES, HUB, NOTES, PIECES, POLES, RED, REEF_AT, SOURCE_NOTES, SPEAKER, STAGED } from "./fields";
import { C, Kit, rad, v, type Materials, type V3 } from "./kit";
import { ARAK, arak, HOPPER, PHARAOH_EXIT, pharaoh, PREDATOR_EXIT, predator, TANK, tankTails, track, type Robot } from "./robots";

/**
 * A quadra que muda de ano com a rolagem. Um número só, `u`, manda em tudo: cada temporada ocupa
 * duas unidades. Na primeira os elementos sobem do carpete e a câmera mostra a quadra inteira; na
 * segunda ela chega perto e o nosso robô daquele ano faz a jogada dele. Rolar para trás desfaz.
 */
export const LAST = 9;
const FOV = 28;
const TAN = Math.tan(rad(FOV / 2));

type View = { az: number; el: number; at: V3; box: V3 };
/** Câmera de cada ano: a quadra inteira e o close da jogada (alvo e tamanho do que precisa caber). */
const VIEWS: { wide: { az: number; el: number }; close: View }[] = [
  { wide: { az: 24, el: 36 }, close: { az: 42, el: 24, at: [1.75, 2.1, 0.5], box: [2.7, 2.6, 1.3] } },
  { wide: { az: -22, el: 36 }, close: { az: 19, el: 33, at: [1.6, 5.75, 0.95], box: [3.3, 3.0, 2.4] } },
  { wide: { az: 26, el: 34 }, close: { az: 14, el: 20, at: [5.1, 4.0, 0.95], box: [2.9, 1.6, 2.0] } },
  { wide: { az: -24, el: 37 }, close: { az: -14, el: 24, at: [4.1, 3.4, 0.95], box: [5.0, 3.4, 2.3] } },
  { wide: { az: 14, el: 40 }, close: { az: 4, el: 22, at: [8.27, 3.6, 0.45], box: [11.5, 1.4, 1.5] } },
];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => x * x * (3 - 2 * x);
const span = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Ruído fixo por índice, para espalhar sem sortear a cada quadro. */
const noise = (i: number, s = 1) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export type FieldScene = { setTarget: (u: number, jump?: boolean) => void; dispose: () => void };
type Options = {
  /** Etiquetas em HTML: data-year (índice) e data-at ("x,y,z" na quadra). */
  labels: HTMLElement[];
  still?: boolean;
  onLost: () => void;
};

/** Peças de jogo iguais, desenhadas de uma vez. */
class Pieces {
  mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, n: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  set(i: number, p: V3, q: THREE.Quaternion = this.q.identity(), size = 1) {
    this.mesh.setMatrixAt(i, this.m.compose(v(p), q, this.s.setScalar(size)));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  hide(i: number) {
    this.set(i, [0, 0, -5], undefined, 0);
  }
}

const Y = new THREE.Vector3(0, 1, 0);
/** Giro que leva o eixo da peça para uma direção da quadra. */
const toward = (d: V3) => new THREE.Quaternion().setFromUnitVectors(Y, v(d).normalize());
const LYING = toward([0, 1, 0]);
const SLOPED = toward([Math.cos(rad(35)), 0, Math.sin(rad(35))]);

export async function createField(host: HTMLElement, { labels, still, onLost }: Options): Promise<FieldScene> {
  const [art, clipped] = [await loadArt(), [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)]];
  const tank = await tankTails(clipped);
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

  const cones = add(0, coneGeo, PIECES.cone, coneAt.length + 1);
  const cubes = add(0, cubeGeo, PIECES.cube, cubeAt.length);
  const notes = add(1, noteGeo, PIECES.note, noteAt.length + 1);
  const storedNotes = add(1, noteGeo, PIECES.note, noteStill.length);
  const corals = add(2, coralGeo, PIECES.coral, markAt.length + 4);
  const algae = add(2, new THREE.SphereGeometry(0.205, 32, 20), PIECES.algae, algaeAt.length + markAt.length);
  const SHOTS = 44;
  const fuel = add(3, new THREE.SphereGeometry(0.075, 14, 10), PIECES.fuel, fuelAt.length + SHOTS + HOPPER.length);

  /** Cai do alto, quica de leve e para. */
  const falling = (k: number) => (k < 0.72 ? 2.8 * (1 - (k / 0.72) ** 2) : 0.4 * ((k - 0.72) / 0.28) * (1 - (k - 0.72) / 0.28));
  const spin = new THREE.Quaternion();

  // ───────────── Robôs ─────────────
  const pred = predator(mats);
  const ark = arak(mats);
  const phar = pharaoh(mats);
  const robots: Robot[] = [tank, pred, ark, phar];
  robots.forEach((r) => scene.add(r.group));
  /** Põe o robô na quadra do ano (x, y e giro em graus). `up` 0 = escondido embaixo do carpete. */
  const station = (r: Robot, year: number, x: number, y: number, yaw: number, up = 1) => {
    const { L, W } = FIELDS[year];
    r.group.visible = up > 0.001;
    r.group.position.set(x - L / 2, -(1 - ease(up)) * r.height, W / 2 - y);
    r.group.rotation.y = rad(yaw);
  };

  // O fim: os quatro robôs em fila e uma vaga marcada para o próximo
  const vaga = new Kit();
  const LINE = { y: 3.3, x: [-4.8, -2.4, 0, 2.4, 4.8].map((x) => x + 8.27) };
  LINE.x.forEach((x, i) => vaga.art(String(2023 + i), [x, LINE.y - 1.05, 0.006], 1.15, 0.45, -90, 90));
  for (let i = 0; i < 4; i++) {
    vaga.at(LINE.x[4], LINE.y, i * 90, () => {
      for (const d of [-0.4, -0.13, 0.13, 0.4]) vaga.box([0.5, d, 0.004], [0.05, 0.17, 0.006], C.white);
    });
  }
  const ending = solid({ vertexColors: true, roughness: 0.9, transparent: true });
  const endArt = Object.fromEntries([2023, 2024, 2025, 2026, 2027].map((y) => [y, new THREE.MeshStandardMaterial({ map: art[y], transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })]));
  const vagaGroup = vaga.build({ ...mats, matte: ending, art: endArt });
  vagaGroup.position.set(-FIELDS[4].L / 2, 0, FIELDS[4].W / 2);
  vagaGroup.traverse((o) => (o.castShadow = false));
  scene.add(vagaGroup);

  // ───────────── As jogadas, com t de 0 a 1 ─────────────
  const plays: ((t: number, up: number, sunk: number) => void)[] = [
    // 2023: o Tank Tails põe o cone na haste do meio
    (t, up) => {
      const y = POLES[1];
      const x = track([[0, 2.42], [0.32, 2.42], [0.52, 0.8 + TANK.coneAhead], [0.72, 0.8 + TANK.coneAhead], [0.9, 2.42]], t);
      station(tank, 0, x, y, 180, up);
      tank.pose(t);
      const i = coneAt.length;
      if (t < TANK.drop) return cones.hide(i);
      const fall = span(t, TANK.drop, TANK.drop + 0.07);
      cones.set(i, [0.8, y, mix(TANK.coneBase, 0.695, fall * fall) - (1 - up) * 1.4]);
    },
    // 2024: o Predator atira de costas para o speaker e busca as próximas notes
    (t, up, sunk) => {
      const x = track([[0, 1.5], [0.2, 1.5], [0.4, 2.4], [0.62, 2.4], [0.8, 2.42]], t);
      const y = track([[0, 5.55], [0.62, 5.55], [0.8, 6.73]], t);
      const yaw = track([[0, 0], [0.62, 0], [0.8, 28]], t);
      station(pred, 1, x, y, yaw, up);
      const inside = (dx: number, dz: number): V3 => [x + Math.cos(rad(yaw)) * dx, y + Math.sin(rad(yaw)) * dx, dz - (1 - up) * 0.6];
      const shot = (i: number, from: number, home: V3 | null, grab: number) => {
        const s = span(t, from, from + 0.13);
        if (s >= 1) return notes.hide(i);
        if (s > 0) {
          const a = inside(PREDATOR_EXIT[0], PREDATOR_EXIT[2]);
          spin.setFromAxisAngle(Y, s * 9);
          return notes.set(i, [mix(a[0], SPEAKER.x, s), mix(a[1], SPEAKER.y, s), mix(a[2], SPEAKER.z, s) + 1.5 * s * (1 - s)], spin);
        }
        if (home && t < grab) return; // ainda no chão, quem cuida é a entrada das peças
        const k = home ? span(t, grab, grab + 0.05) : 1;
        const p = inside(0.05, 0.38);
        const h = home ?? p;
        notes.set(i, [mix(h[0], p[0], k), mix(h[1], p[1], k), mix(h[2], p[2], k)]);
      };
      if (sunk > 0 && t < 1) return;
      shot(noteAt.length, 0.1, null, 0);
      shot(1, 0.49, NOTES.wing[1], 0.36);
      shot(2, 0.86, NOTES.wing[2], 0.77);
    },
    // 2025: o Arak preenche o mesmo galho do L1 ao L4
    (t, up, sunk) => {
      const y = REEF_AT.y - BRANCH.side;
      const goals = (["L1", "L2", "L3", "L4"] as const).map((l) => BRANCH[l]);
      const turns = [LYING, SLOPED, SLOPED, toward([0, 0, 1])];
      const c = clamp01((t - 0.12) / 0.86) * 4;
      const now = Math.min(3, Math.floor(c));
      const k = c >= 4 ? 1 : c - now;
      const near = REEF_AT.x + 0.832 + 0.5;
      const x = t < 0.12 ? mix(near + 0.75, near + 0.45, ease(t / 0.12)) : near + 0.45 * (1 - ease(span(k, 0.05, 0.42)) + ease(span(k, 0.68, 0.95)));
      const [, gz] = goals[now];
      const high = [gz + 0.1, gz + 0.03, gz + 0.03, gz + 0.12][now];
      const z = mix(ARAK.rest, Math.max(ARAK.rest, high), ease(span(k, 0, 0.36)) * (1 - ease(span(k, 0.72, 1))));
      station(ark, 2, x, y, 180, up);
      ark.lift(z);
      const drop = (1 - up) * ark.height;
      goals.forEach(([gx, goal], i) => {
        const id = markAt.length + i;
        const s = i < now ? 1 : i > now ? 0 : ease(span(k, 0.46, 0.62));
        if (i > now || (i === 0 && t === 0 && up < 1)) return corals.hide(id);
        const size = i < now ? 1 : ease(span(k, i === 0 ? -0.1 : 0, i === 0 ? 0 : 0.08));
        const tip: V3 = i === 0 ? [REEF_AT.x + gx, y, goal] : i === 3 ? [REEF_AT.x + gx, y, goal - 0.09] : [REEF_AT.x + gx - 0.06, y, goal - 0.045];
        const held: V3 = [x - ARAK.reach, y, z + 0.02];
        spin.copy(LYING).slerp(turns[i], i < now ? 1 : ease(span(k, 0.05, 0.36)));
        corals.set(id, [mix(held[0], tip[0], s), y, mix(held[2], tip[2], s) - (s < 1 ? drop : 0) - sunk * 2], spin, size);
      });
      // A alga dessa face sai do caminho e rola pelo carpete
      const roll = span(t, 0.0, 0.13);
      if (roll > 0 && sunk === 0) {
        const [ax, ay, az] = algaeAt[0];
        algae.set(0, [ax + 0.5 * roll, ay + 1.9 * ease(roll), Math.max(0.205, az - 2.6 * roll * roll)]);
      }
    },
    // 2026: o Pharaoh esvazia a caçamba no hub, e o fuel volta para o meio da quadra
    (t, up, sunk) => {
      const [x, y] = [2.35, 2.55];
      const yaw = (Math.atan2(HUB.y - y, HUB.x - x) * 180) / Math.PI;
      station(phar, 3, x, y, yaw, up);
      const at = (p: V3): V3 => {
        const [cs, sn] = [Math.cos(rad(yaw)), Math.sin(rad(yaw))];
        return [x + p[0] * cs - p[1] * sn, y + p[0] * sn + p[1] * cs, p[2] - (1 - ease(up)) * phar.height];
      };
      const from = at(PHARAOH_EXIT);
      for (let i = 0; i < SHOTS; i++) {
        const id = fuelAt.length + i;
        const start = 0.04 + i * 0.0175;
        const s = span(t, start, start + 0.12);
        const out = span(t, start + 0.15, start + 0.36);
        if (s <= 0 || up < 1 || (s >= 1 && out <= 0)) {
          fuel.hide(id);
        } else if (s < 1) {
          const [dx, dy] = [(noise(i) - 0.5) * 0.3, (noise(i, 2) - 0.5) * 0.3];
          fuel.set(id, [mix(from[0], HUB.x + dx, s), mix(from[1], HUB.y + dy, s), mix(from[2], HUB.z - 0.15, s) + 5.2 * s * (1 - s)]);
        } else {
          const lane = ((i % 4) - 1.5) * 0.27;
          const k = 1 - (1 - out) ** 2;
          const far = 0.45 + noise(i, 3) * 1.25;
          const hop = Math.abs(Math.sin(out * 9)) * 0.16 * (1 - out) ** 2;
          fuel.set(id, [mix(5.22, 5.3 + far, k), HUB.y + lane + lane * 2.1 * k + (noise(i, 4) - 0.5) * 0.5 * k, 0.075 + 0.2 * (1 - k) ** 3 + hop - sunk * 0.4]);
        }
      }
      HOPPER.forEach((p, i) => {
        const id = fuelAt.length + SHOTS + i;
        const left = 1 - span(t, 0.1, 0.85);
        if (i >= HOPPER.length * left || up <= 0) fuel.hide(id);
        else fuel.set(id, at(p));
      });
    },
  ];

  /** Entrada e saída das peças do ano `i`. */
  const pieces = (i: number, u: number, sunk: number) => {
    const from = 2 * i + (i ? 0.14 : -0.4);
    const rise = (n: number, total: number) => span(u, from + (0.22 * n) / total, from + (0.22 * n) / total + 0.3);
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
      const k = ease(span(u, 2.05, 2.5));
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

  // ───────────── Câmera ─────────────
  const frame = { fx: 0.5, fy: 0.5, w: 0.6, h: 0.8, aspect: 1 };
  const size = { w: 1, h: 1 };
  const layOut = (w: number, h: number) => {
    const wide = w >= 1024;
    frame.fx = wide && !still ? 0.68 : 0.5;
    frame.fy = still ? 0.5 : wide ? 0.53 : 0.37;
    frame.w = wide && !still ? 0.62 : 0.96;
    frame.h = still ? 0.7 : wide ? 0.72 : 0.42;
    frame.aspect = w / h;
    camera.aspect = w / h;
    camera.setViewOffset(w, h, (0.5 - frame.fx) * w, (0.5 - frame.fy) * h, w, h);
  };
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
  type Shot = { u: number; az: number; el: number; at: THREE.Vector3; box: V3 };
  const shots: Shot[] = VIEWS.flatMap(({ wide, close }, i) => {
    const { L, W } = FIELDS[i];
    const all = { az: rad(wide.az), el: rad(wide.el), at: new THREE.Vector3(0, 0.4, 0), box: [L + 0.6, W, 1.6] as V3 };
    const [x, y, z] = close.at;
    const tight = { az: rad(close.az), el: rad(close.el), at: new THREE.Vector3(x - L / 2, z, W / 2 - y), box: close.box };
    return [
      { u: 2 * i + 0.12, ...all },
      { u: 2 * i + 0.6, ...all, az: all.az + rad(wide.az > 0 ? 7 : -7) },
      { u: 2 * i + (i === 4 ? 0.95 : 1.05), ...tight },
      { u: 2 * i + 1.66, ...tight, az: tight.az - rad(8) },
    ];
  });
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const aim = new THREE.Vector3();
  const setCamera = (u: number) => {
    let i = 0;
    while (i < shots.length - 2 && u > shots[i + 1].u) i++;
    const [a, b] = [shots[i], shots[i + 1]];
    const k = ease(span(u, a.u, b.u));
    const az = mix(a.az, b.az, k) + rad(mouse.x * 5);
    const el = Math.max(rad(8), mix(a.el, b.el, k) - rad(mouse.y * 3));
    const d = Math.exp(mix(Math.log(reach(az, el, a.box)), Math.log(reach(az, el, b.box)), k));
    reach(az, el, a.box);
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

  const tags = labels.map((el) => {
    const year = Number(el.dataset.year);
    const { L, W } = FIELDS[year];
    const [x, y, z] = (el.dataset.at ?? "0,0,0").split(",").map(Number);
    return { el, year, p: new THREE.Vector3(x - L / 2, z, W / 2 - y) };
  });
  const p = new THREE.Vector3();

  const draw = (u: number) => {
    const active = Math.max(0, Math.min(4, Math.floor((u + 0.25) / 2)));
    years.forEach(({ i, root, movers, paint, tape }) => {
      const start = 2 * i + (i ? -0.12 : -0.62);
      const out = 2 * i + 1.72;
      root.visible = i < 4 && u > start && u < out + 0.5;
      if (!root.visible) return;
      for (const { o, height, delay } of movers) {
        const k = ease(span(u, start + delay, start + delay + 0.42)) * (1 - ease(span(u, out + delay * 0.4, out + delay * 0.4 + 0.28)));
        o.visible = k > 0.001;
        o.position.y = -(1 - k) * height;
      }
      paint.opacity = span(u, start + 0.05, start + 0.4) * (1 - span(u, out, out + 0.25));
      tape.visible = paint.opacity > 0.01;
      const sunk = ease(span(u, out, out + 0.3));
      pieces(i, u, sunk);
      const on = span(u, start + 0.45, start + 0.75) * (1 - span(u, out, out + 0.22));
      plays[i](span(u, 2 * i + 0.88, 2 * i + 1.66), on, sunk);
    });

    // A fila do fim
    const end = span(u, 8.0, 8.7);
    robots.forEach((r, i) => {
      if (u > 7.98) {
        if (r === tank) tank.pose(0);
        if (r === ark) ark.lift(ARAK.rest);
        station(r, 4, LINE.x[i], LINE.y, -90, span(end, i * 0.15, i * 0.15 + 0.4));
      } else if (!years[i].root.visible) r.group.visible = false;
    });
    const mark = span(u, 8.1, 8.6);
    vagaGroup.visible = mark > 0;
    ending.opacity = mark;
    Object.values(endArt).forEach((m) => (m.opacity = mark));

    const turn = Math.max(0, Math.min(3.999, (u - 1.75) / 2));
    const e = Math.floor(turn);
    surround(edges[e], edges[e + 1], ease(clamp01((turn - e) * 4)));

    setCamera(u);
    renderer.render(scene, camera);

    for (const { el, year, p: at } of tags) {
      const show = !still && year === active && u > 2 * year + (year ? 0.4 : -0.05) && u < 2 * year + 0.82;
      el.style.opacity = show ? "1" : "0";
      if (!show) continue;
      p.copy(at).project(camera);
      el.style.transform = `translate(${((p.x + 1) / 2) * size.w}px, ${((1 - p.y) / 2) * size.h}px)`;
    }
  };

  let target = -0.7;
  let now = target;
  let raf = 0;
  let last = 0;
  // Só desenha quando algo mudou: parado, não gasta bateria
  const loop = (time: number) => {
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    const chase = 1 - Math.exp(-dt * 6);
    now += (target - now) * chase;
    mouse.x += (mouse.tx - mouse.x) * chase;
    mouse.y += (mouse.ty - mouse.y) * chase;
    const rest = Math.abs(target - now) < 0.0006 && Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) < 0.002;
    if (rest) now = target;
    draw(now);
    raf = rest ? 0 : requestAnimationFrame(loop);
  };
  const wake = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };

  await renderer.compileAsync(scene, camera);

  const ro = new ResizeObserver(() => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    size.w = width;
    size.h = height;
    renderer.setSize(width, height, false);
    layOut(width, height);
    draw(now);
  });
  ro.observe(host);

  const onMove = (e: PointerEvent) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
    const r = host.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight) wake();
  };
  if (fine && !still) window.addEventListener("pointermove", onMove, { passive: true });

  return {
    setTarget: (u, jump) => {
      target = u;
      if (jump) {
        now = u;
        draw(now);
      } else wake();
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      Object.values(art).forEach((t) => t.dispose());
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
