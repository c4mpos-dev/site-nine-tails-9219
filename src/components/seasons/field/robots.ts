import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BLUE } from "./fields";
import { C, Kit, rad, type Materials, type V3 } from "./kit";

/**
 * Os robôs da equipe na quadra. O Tank Tails é o modelo detalhado que já existe no site; os outros
 * são versões simples, feitas a partir das fotos. `guest` é o robô neutro das outras equipes.
 * Cada um aponta para +x, com o centro no chão em (0, 0).
 */
export type Robot = { group: THREE.Group; height: number };

const GREEN = 0x5fc23c;
const PLUM = 0x34204f;

/** Base com bumpers na cor da aliança e o número da equipe nos quatro lados. */
function base(k: Kit, color: number, half: [number, number] = [0.44, 0.42]) {
  const [hx, hy] = half;
  const ring = (x: number, y: number, c: number): [number, number][] => [
    [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c], [-x + c, -y],
  ];
  k.prism(ring(hx, hy, 0.035), 0.05, 0.18, color);
  k.prism(ring(hx - 0.085, hy - 0.085, 0.01), 0.04, 0.186, C.dark);
  k.art("number", [hx + 0.004, 0, 0.115], 0.36, 0.1125, 0);
  k.art("number", [-hx - 0.004, 0, 0.115], 0.36, 0.1125, 180);
  k.art("number", [0, hy + 0.004, 0.115], 0.36, 0.1125, 90);
  k.art("number", [0, -hy - 0.004, 0.115], 0.36, 0.1125, -90);
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    k.pipe([x * (hx - 0.17), y * (hy - 0.15), 0.05], [x * (hx - 0.17), y * (hy - 0.12), 0.05], 0.05, C.black);
    k.pipe([x * (hx - 0.17), y * (hy - 0.17), 0.186], [x * (hx - 0.17), y * (hy - 0.17), 0.21], 0.075, C.dark, "matte", 14);
  }
}

/** Rolete com rodinhas de borracha. */
function roller(k: Kit, x: number, z: number, half: number, r: number, color: number, n = 6) {
  k.pipe([x, -half, z], [x, half, z], 0.011, C.alu, "metal", 8);
  for (let i = 0; i < n; i++) {
    const y = -half + ((i + 0.5) * 2 * half) / n;
    k.pipe([x, y - half / n + 0.012, z], [x, y + half / n - 0.012, z], r, color, "matte", 14);
  }
}

/** Boca do lançador do Predator: por onde a note sai, para trás. */
export const PREDATOR_EXIT: V3 = [-0.36, 0, 0.5];
export function predator(m: Materials, color = BLUE): Robot {
  const k = new Kit();
  base(k, color);
  for (const s of [-1, 1]) {
    k.panel([[-0.33, s * 0.21, 0.18], [-0.2, s * 0.21, 0.18], [-0.12, s * 0.21, 0.36], [0.32, s * 0.21, 0.3], [0.32, s * 0.21, 0.37], [-0.16, s * 0.21, 0.5], [-0.33, s * 0.21, 0.5]], C.sheet, "metal");
    // Volantes do lançador, na traseira
    k.pipe([-0.22, s * 0.06, 0.45], [-0.22, s * 0.17, 0.45], 0.085, C.steel, "metal", 20);
    k.bar([0.2, s * 0.25, 0.32], [0.5, s * 0.25, 0.2], 0.035, C.sheet, "metal");
    k.bar([0.5, s * 0.25, 0.2], [0.4, s * 0.25, 0.42], 0.028, C.black);
  }
  k.panel([[-0.14, -0.19, 0.425], [-0.14, 0.19, 0.425], [0.3, 0.19, 0.335], [0.3, -0.19, 0.335]], C.white);
  k.box([-0.05, 0, 0.24], [0.3, 0.3, 0.1], C.black);
  k.box([0.04, -0.12, 0.31], [0.16, 0.05, 0.03], 0xb3202a);
  roller(k, 0.24, 0.49, 0.2, 0.065, GREEN);
  roller(k, 0.5, 0.2, 0.24, 0.035, GREEN, 8);
  roller(k, 0.42, 0.4, 0.22, 0.032, 0xf0b400, 3);
  k.pipe([-0.3, 0.2, 0.5], [-0.3, 0.2, 0.56], 0.025, 0xff7a1a);
  return { group: k.build(m), height: 0.6 };
}

export type Arak = Robot & { lift: (z: number) => void };
/** A altura mais baixa do carrinho do elevador e o quanto a garra avança. */
export const ARAK = { rest: 0.42, reach: 0.4 };
export function arak(m: Materials, color = BLUE): Arak {
  const group = new THREE.Group();
  const k = new Kit();
  base(k, color);
  for (const s of [-1, 1]) {
    k.bar([0.1, s * 0.17, 0.18], [0.1, s * 0.17, 1.08], 0.05, PLUM);
    k.bar([-0.28, s * 0.17, 0.2], [0.08, s * 0.17, 0.86], 0.045, PLUM);
    k.panel([[-0.22, s * 0.165, 0.2], [0.08, s * 0.165, 0.2], [0.08, s * 0.165, 0.7]], C.black);
    k.panel([[0.02, s * 0.2, 0.78], [0.14, s * 0.2, 0.78], [0.14, s * 0.2, 1.02], [0.02, s * 0.2, 0.95]], C.black);
  }
  k.bar([0.1, -0.19, 1.08], [0.1, 0.19, 1.08], 0.05, PLUM);
  k.bar([0.1, -0.17, 0.62], [0.1, 0.17, 0.62], 0.04, PLUM);
  k.box([-0.12, 0, 0.27], [0.2, 0.18, 0.18], C.black);
  k.bar([-0.32, -0.2, 0.18], [-0.32, -0.2, 0.5], 0.05, PLUM);
  k.box([-0.05, -0.215, 0.62], [0.09, 0.05, 0.16], C.black);
  group.add(k.build(m));

  // Dois estágios que saem um de dentro do outro
  const slide = (y: number, w: number) => {
    const s1 = new Kit();
    for (const s of [-1, 1]) s1.bar([0.12, s * y, 0.2], [0.12, s * y, 1.04], w, PLUM);
    for (const z of [0.22, 1.03]) s1.bar([0.12, -y, z], [0.12, y, z], w, PLUM);
    const o = s1.build(m);
    group.add(o);
    return o;
  };
  const outer = slide(0.128, 0.036);
  const inner = slide(0.09, 0.032);

  const s2 = new Kit();
  s2.box([0.14, 0, 0], [0.05, 0.2, 0.2], C.black);
  for (const s of [-1, 1]) {
    s2.bar([0.15, s * 0.09, 0], [0.36, s * 0.085, 0.02], 0.028, PLUM);
    s2.pipe([0.34, s * 0.09, -0.03], [0.34, s * 0.09, 0.05], 0.045, GREEN, "matte", 16);
  }
  s2.box([0.24, 0, -0.05], [0.12, 0.1, 0.07], C.dark);
  const carriage = s2.build(m);
  group.add(carriage);
  return {
    group,
    height: 2.2,
    lift: (z) => {
      carriage.position.y = z;
      inner.position.y = Math.max(0, z - ARAK.rest - 0.35);
      outer.position.y = inner.position.y / 2;
    },
  };
}

/** De onde o Pharaoh atira. */
export const PHARAOH_EXIT: V3 = [0.05, 0, 0.74];
export function pharaoh(m: Materials, color = BLUE): Robot {
  const k = new Kit();
  base(k, color);
  const [x0, x1, y, z0, z1] = [-0.34, 0.2, 0.33, 0.18, 0.7];
  // Caçamba: laterais pretas com o nome, frente e fundo brancos
  for (const s of [-1, 1]) {
    k.box([(x0 + x1) / 2, s * y, (z0 + z1) / 2], [x1 - x0, 0.014, z1 - z0], C.black);
    k.art("pharaoh", [(x0 + x1) / 2, s * (y + 0.01), 0.52], 0.46, 0.23, s * 90);
    k.box([(x0 + x1) / 2, s * (y + 0.009), 0.35], [0.09, 0.006, 0.12], 0x8a8f99, "metal");
    k.bar([x1, s * 0.3, 0.6], [0.5, s * 0.3, 0.3], 0.02, C.clear, "glass", 0.12);
  }
  k.box([x0, 0, (z0 + z1) / 2], [0.014, y * 2, z1 - z0], C.white);
  k.box([x1, 0, 0.36], [0.014, y * 2, 0.36], C.white);
  k.box([(x0 + x1) / 2, 0, 0.44], [x1 - x0 - 0.02, y * 2 - 0.02, 0.01], C.white);
  roller(k, 0.3, 0.6, 0.29, 0.042, GREEN, 9);
  roller(k, 0.42, 0.42, 0.29, 0.026, GREEN, 9);
  k.bar([0.3, -0.29, 0.28], [0.3, 0.29, 0.28], 0.03, C.dark);
  k.pipe([0.24, 0.26, 0.3], [0.24, 0.26, 0.36], 0.03, 0xff8a1a);
  return { group: k.build(m), height: 0.8 };
}

/** Bolas guardadas na caçamba do Pharaoh. */
export const HOPPER = Array.from({ length: 15 }, (_, i): V3 => [-0.27 + (i % 3) * 0.17, -0.25 + Math.floor(i / 3) * 0.125, 0.53 + (i % 2) * 0.02]);

/** Pivô do braço do The Answer. */
const PIVOT: V3 = [-0.1, 0, 0.66];
export type TheAnswer = Robot & {
  /** Leva o centro do cone até (à frente, altura), medidos do centro do robô no chão. */
  aim: (ahead: number, up: number) => void;
  /** Inclinação do cone em relação à vertical, em radianos, para quem desenha a peça. */
  tilt: () => number;
};
export function theAnswer(m: Materials, color = BLUE): TheAnswer {
  const group = new THREE.Group();
  const k = new Kit();
  base(k, color);
  const [px, , pz] = PIVOT;
  for (const s of [-1, 1]) {
    // Cavalete de alumínio com os reforços, como na foto
    k.bar([0.31, s * 0.27, 0.19], [px + 0.05, s * 0.15, pz - 0.06], 0.045, C.alu, "metal");
    k.bar([-0.33, s * 0.27, 0.19], [px - 0.05, s * 0.15, pz - 0.06], 0.045, C.alu, "metal");
    k.bar([-0.35, s * 0.28, 0.2], [0.34, s * 0.28, 0.2], 0.04, C.alu, "metal");
    k.bar([px, s * 0.17, 0.2], [px, s * 0.17, pz], 0.06, C.black);
    k.box([px, s * 0.165, pz - 0.06], [0.16, 0.02, 0.17], C.sheet, "metal");
    // Coroa da corrente que gira o braço
    k.pipe([px, s * 0.1, pz], [px, s * 0.125, pz], 0.125, C.dark, "matte", 28);
    k.pipe([px, s * 0.125, pz], [px, s * 0.2, pz], 0.03, C.sheet, "metal", 16);
    k.bar([px + 0.09, s * 0.112, pz], [px + 0.09, s * 0.112, 0.28], 0.01, C.black);
    k.bar([px - 0.09, s * 0.112, pz], [px - 0.09, s * 0.112, 0.28], 0.01, C.black);
  }
  k.box([px, 0, 0.25], [0.24, 0.3, 0.12], C.black);
  k.box([0.2, 0.1, 0.23], [0.16, 0.12, 0.07], 0xb3202a);
  group.add(k.build(m));

  const arm = new THREE.Group();
  arm.position.set(px, pz, 0);
  group.add(arm);
  const stage = (from: number, to: number, w: number, tone: number, more?: (q: Kit) => void) => {
    const q = new Kit();
    q.bar([from, 0, 0], [to, 0, 0], w, tone, "metal");
    more?.(q);
    const o = q.build(m);
    arm.add(o);
    return o;
  };
  stage(-0.46, 0.5, 0.082, C.alu, (q) => {
    q.box([0.48, 0, 0], [0.05, 0.1, 0.1], C.black);
    q.bar([-0.4, 0.055, 0], [0.3, 0.055, 0], 0.03, C.black);
  });
  const mid = stage(-0.4, 0.58, 0.062, C.sheet, (q) => q.box([0.57, 0, 0], [0.04, 0.078, 0.078], C.black));
  const tip = stage(-0.34, 0.7, 0.044, C.alu, (q) => {
    // Garra: duas chapas claras e as rodinhas verdes que puxam a peça
    for (const s of [-1, 1]) {
      q.panel([[0.62, s * 0.075, -0.07], [0.62, s * 0.075, 0.07], [0.86, s * 0.105, 0.09], [0.86, s * 0.105, -0.09]], C.sheet, "metal");
      for (const z of [-0.055, 0.055]) q.pipe([0.8, s * 0.09, z - 0.03], [0.8, s * 0.09, z + 0.03], 0.042, GREEN, "matte", 16);
    }
    q.box([0.68, 0, 0], [0.09, 0.16, 0.1], C.black);
  });
  const GRIP = 0.8;
  const aim = (ahead: number, up: number) => {
    const [dx, dz] = [ahead - px, up - pz];
    arm.rotation.z = Math.atan2(dz, dx);
    const out = Math.max(0, Math.hypot(dx, dz) - GRIP);
    mid.position.x = out / 2;
    tip.position.x = out;
  };
  aim(0.25, 1.38);
  return { group, height: 1.6, aim, tilt: () => arm.rotation.z };
}

/** Por onde a note sai do Garuttinho: pelas rodas de cima, passando por trás. */
export const GARUTTINHO_EXIT: V3 = [0.22, 0, 0.7];
export function garuttinho(m: Materials, color = BLUE): Robot {
  const k = new Kit();
  base(k, color, [0.47, 0.41]);
  for (const s of [-1, 1]) {
    // Placa triangular com o nome, dos dois lados
    k.panel([[-0.44, s * 0.4, 0.19], [0.16, s * 0.4, 0.19], [-0.14, s * 0.4, 0.57]], C.black);
    k.art("garuttinho", [-0.14, s * 0.408, 0.415], 0.62, 0.465, s * 90);
    k.pipe([-0.14, s * 0.4, 0.42], [-0.14, s * 0.45, 0.42], 0.032, C.sheet, "metal", 16);
    // Rampa de tubinhos na frente, que traz a note do chão
    k.panel([[0.36, s * 0.25, 0.22], [0.5, s * 0.25, 0.1], [0.56, s * 0.25, 0.12], [0.34, s * 0.25, 0.5], [0.12, s * 0.25, 0.52], [0.12, s * 0.25, 0.44]], C.clear, "glass");
    k.bar([0.14, s * 0.26, 0.47], [0.4, s * 0.26, 0.62], 0.03, C.sheet, "metal");
    k.bar([0.4, s * 0.26, 0.5], [0.6, s * 0.26, 0.2], 0.012, C.black);
    k.bar([0.1, s * 0.24, 0.2], [0.14, s * 0.24, 0.5], 0.04, C.black);
  }
  for (let i = 0; i < 7; i++) k.pipe([0.51 - i * 0.03, -0.25, 0.13 + i * 0.05], [0.51 - i * 0.03, 0.25, 0.13 + i * 0.05], 0.011, C.sheet, "metal", 8);
  roller(k, 0.58, 0.22, 0.24, 0.034, C.dark, 5);
  roller(k, 0.52, 0.1, 0.24, 0.034, GREEN, 5);
  roller(k, 0.45, 0.47, 0.24, 0.045, GREEN, 3);
  roller(k, 0.38, 0.66, 0.22, 0.08, GREEN, 4);
  roller(k, 0.2, 0.6, 0.22, 0.07, GREEN, 4);
  roller(k, 0.06, 0.54, 0.22, 0.055, C.dark, 2);
  k.box([0.02, 0, 0.27], [0.34, 0.4, 0.14], C.black);
  for (const y of [-0.12, 0.06]) k.pipe([0.02, y, 0.38], [0.02, y + 0.1, 0.38], 0.06, C.dark, "matte", 16);
  // Suporte da câmera com a luz verde, na traseira
  k.bar([-0.3, 0.1, 0.2], [-0.36, 0.1, 0.6], 0.035, C.black);
  k.box([-0.4, 0.1, 0.63], [0.13, 0.22, 0.09], C.black);
  k.box([-0.33, 0.1, 0.65], [0.02, 0.16, 0.11], 0x35d04a);
  k.box([-0.08, 0.1, 0.62], [0.06, 0.08, 0.1], 0xf0b400);
  return { group: k.build(m), height: 0.75 };
}

/** O robô de outra equipe: a forma típica do ano, em cinza, com o número dela. */
export function guest(m: Materials, color: number, year: number, seed: number): Robot {
  const k = new Kit();
  base(k, color);
  const tall = [0, 0.12, -0.1, 0.06][seed % 4];
  k.box([-0.12, 0, 0.26], [0.34, 0.46, 0.14], C.black);
  if (year === 0) {
    const top = 0.86 + tall;
    for (const s of [-1, 1]) {
      k.bar([0.26, s * 0.2, 0.19], [-0.1, s * 0.12, top], 0.045, C.alu, "metal");
      k.bar([-0.32, s * 0.2, 0.19], [-0.14, s * 0.12, top], 0.045, C.alu, "metal");
    }
    k.pipe([-0.12, -0.16, top], [-0.12, 0.16, top], 0.05, C.dark, "matte", 16);
    k.bar([-0.3, 0, top - 0.12], [0.36, 0, top + 0.3], 0.06, C.sheet, "metal");
    k.box([0.4, 0, top + 0.32], [0.12, 0.24, 0.1], C.dark);
  } else if (year === 1) {
    const z = 0.52 + tall;
    for (const s of [-1, 1]) k.panel([[-0.32, s * 0.2, 0.19], [0.1, s * 0.2, 0.19], [0.3, s * 0.2, 0.32], [-0.2, s * 0.2, z], [-0.32, s * 0.2, z]], C.sheet, "metal");
    k.panel([[-0.22, -0.19, z - 0.03], [-0.22, 0.19, z - 0.03], [0.28, 0.19, 0.31], [0.28, -0.19, 0.31]], C.dark);
    for (const s of [-1, 1]) k.pipe([-0.24, s * 0.05, z - 0.04], [-0.24, s * 0.17, z - 0.04], 0.07, C.steel, "metal", 18);
    roller(k, 0.42, 0.24, 0.24, 0.035, C.dark, 6);
  } else if (year === 2) {
    const top = 1.05 + tall;
    for (const s of [-1, 1]) {
      k.bar([0.04, s * 0.2, 0.19], [0.04, s * 0.2, top], 0.05, C.alu, "metal");
      k.bar([-0.32, s * 0.2, 0.19], [0.02, s * 0.2, 0.62], 0.035, C.alu, "metal");
      k.bar([0.06, s * 0.13, 0.22], [0.06, s * 0.13, top - 0.04], 0.034, C.sheet, "metal");
    }
    for (const z of [top, 0.4]) k.bar([0.04, -0.2, z], [0.04, 0.2, z], 0.045, C.alu, "metal");
    k.box([0.18, 0, 0.62], [0.22, 0.22, 0.14], C.dark);
  } else {
    const z = 0.6 + tall;
    for (const s of [-1, 1]) k.box([-0.08, s * 0.32, (0.19 + z) / 2], [0.52, 0.014, z - 0.19], C.clear, "glass");
    for (const x of [-0.34, 0.18]) for (const s of [-1, 1]) k.bar([x, s * 0.32, 0.19], [x, s * 0.32, z], 0.03, C.alu, "metal");
    for (const s of [-1, 1]) k.bar([-0.34, s * 0.32, z], [0.18, s * 0.32, z], 0.03, C.alu, "metal");
    k.box([-0.08, 0, 0.36], [0.5, 0.62, 0.012], C.dark);
    k.pipe([-0.2, -0.1, z - 0.05], [-0.2, 0.1, z - 0.05], 0.08, C.steel, "metal", 18);
    roller(k, 0.36, 0.42, 0.28, 0.034, C.dark, 7);
  }
  return { group: k.build(m), height: 1.5 };
}

export type TankTails = Robot & { pose: (t: number) => void; paint: (color: number) => void };
type Keys = [number, number][];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => x * x * (3 - 2 * x);
export function track(keys: Keys, t: number) {
  for (let i = 0; i < keys.length - 1; i++) {
    const [[t0, a], [t1, b]] = [keys[i], keys[i + 1]];
    if (t < t1) return a + (b - a) * ease(clamp01((t - t0) / (t1 - t0)));
  }
  return keys[keys.length - 1][1];
}

/** A jogada de 2023: levantar o braço, encostar na grade e soltar o cone na haste alta. */
const ARM: Keys = [[0, -8], [0.32, 34.4], [0.84, 34.4], [1, 8]];
const EXTEND: Keys = [[0, 0], [0.32, 0.993], [0.8, 0.993], [0.96, 0.1]];
const DROP = 0.64;
export async function tankTails(clip: THREE.Plane[]): Promise<TankTails> {
  const gltf = await new GLTFLoader().loadAsync("/models/tank-tails.glb");
  const world = gltf.scene;
  const get = (n: string) => {
    const o = world.getObjectByName(n);
    if (!o) throw new Error(`peça ausente no modelo: ${n}`);
    return o;
  };
  get("field_props").visible = false;
  world.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    for (const mat of [o.material].flat() as THREE.Material[]) mat.clippingPlanes = clip;
  });
  // Os bumpers trocam de cor conforme a aliança
  const cloth = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  get("bumper_ring").traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const own = cloth.get(o.material) ?? (o.material as THREE.MeshStandardMaterial).clone();
    cloth.set(o.material, own);
    o.material = own;
  });
  const paint = (color: number) => cloth.forEach((c) => c.color.set(color));
  paint(BLUE);
  // Para a haste alta os estágios saem mais: a parte que fica escondida dentro do tubo é maior
  for (const [n, more] of [["arm_stage2_tube", 0.33], ["arm_stage3_tube", 0.3]] as const) {
    const o = get(n);
    const w = n === "arm_stage2_tube" ? 0.7 : 0.66;
    o.scale.x = (w + more) / w;
    o.position.x -= more / 2;
  }
  const [robot, arm, st2, st3, claw, cone, rope, anchor] = ["TankTails_9219", "arm", "arm_stage2", "arm_stage3", "claw", "game_piece_cone", "winch_rope", "arm_rope_anchor"].map(get);
  const fingers = ["claw_finger_R", "claw_finger_L"].map(get);
  const rest = { arm: arm.rotation.z, claw: claw.rotation.z };

  world.updateMatrixWorld(true);
  const at = anchor.getWorldPosition(new THREE.Vector3());
  const ends = [-0.5, 0.5].map((y) => rope.localToWorld(new THREE.Vector3(0, y, 0)));
  ends.sort((a, b) => b.distanceTo(at) - a.distanceTo(at));
  const top = robot.worldToLocal(ends[0].clone());
  const box = new THREE.Box3().setFromObject(get("chassis"));
  world.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);

  const group = new THREE.Group();
  group.add(world);
  const UP = new THREE.Vector3(0, 1, 0);
  const move = (t: number) => {
    const a = rad(track(ARM, t));
    arm.rotation.z = a;
    claw.rotation.z = rest.claw - (a - rest.arm);
    st2.position.x = st3.position.x = track(EXTEND, t) / 2;
    const grip = 1 - clamp01((t - DROP + 0.03) / 0.05);
    fingers.forEach((f) => (f.position.z = Math.sign(f.position.z) * (0.116 - 0.05 * grip)));
    group.updateMatrixWorld(true);
    const b = robot.worldToLocal(anchor.getWorldPosition(new THREE.Vector3()));
    rope.position.addVectors(top, b).multiplyScalar(0.5);
    rope.quaternion.setFromUnitVectors(UP, b.clone().sub(top).normalize());
    rope.scale.y = top.distanceTo(b);
  };

  const pose = (t: number) => {
    move(t);
    // Depois de solto, o cone fica na quadra (quem desenha é a cena)
    cone.visible = t < DROP;
  };
  pose(0);
  return { group, height: 1.4, pose, paint };
}
export const TANK = { drop: DROP, coneBase: 1.21, coneAhead: 1.47 };
