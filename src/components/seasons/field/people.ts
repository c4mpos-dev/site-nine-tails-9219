import * as THREE from "three";
import { C, Kit, v, type Materials, type V3 } from "./kit";

/**
 * O jogador humano da substation em 2023. De longe era difícil ver se dava para pegar a peça, então
 * ele avisava com um macarrão de piscina: ponta vermelha para cima, espera; verde para cima, pode vir.
 */
const SKIN = 0xc48e6c;
const HAIR = 0x2b1c16;
const SHIRT = 0x5c1c72;
const PANTS = 0x23242a;

const oval = (rx: number, ry: number): [number, number][] =>
  Array.from({ length: 20 }, (_, i) => [Math.cos((i / 10) * Math.PI) * rx, Math.sin((i / 10) * Math.PI) * ry]);

export function humanPlayer(mats: Materials, [x, y]: [number, number]) {
  // De frente para a quadra: x é para a frente e y para a esquerda dele
  const k = new Kit();
  for (const s of [-1, 1]) {
    k.box([0.04, s * 0.1, 0.04], [0.27, 0.1, 0.08], C.white);
    k.bent([[0, s * 0.1, 0.08], [0.015, s * 0.1, 0.5], [0, s * 0.09, 0.92]], 0.07, PANTS);
  }
  k.prism(oval(0.11, 0.165), 0.88, 1.2, SHIRT, "matte", oval(0.12, 0.185));
  k.prism(oval(0.12, 0.185), 1.2, 1.44, SHIRT, "matte", oval(0.075, 0.13));
  for (const s of [-1, 1]) k.ball([0, s * 0.15, 1.375], 0.068, SHIRT);
  // Corrente prateada no pescoço
  k.pipe([0, 0, 1.4], [0.015, 0, 1.54], 0.05, SKIN);
  k.bent([[0.03, -0.075, 1.45], [0.085, -0.045, 1.4], [0.105, 0, 1.375], [0.085, 0.045, 1.4], [0.03, 0.075, 1.45]], 0.007, 0xe4e7ec, "metal");
  // Cabeça, cabelo e óculos
  k.ball([0.03, 0, 1.62], 0.098, SKIN);
  k.ball([0.045, 0, 1.575], 0.075, SKIN);
  k.ball([0.128, 0, 1.605], 0.017, SKIN);
  for (const s of [-1, 1]) k.ball([0.02, s * 0.098, 1.61], 0.022, SKIN);
  k.ball([0.0, 0, 1.655], 0.106, HAIR);
  k.ball([0.045, 0, 1.715], 0.072, HAIR);
  for (const s of [-1, 1]) {
    const lens: V3[] = [[0.13, s * 0.012, 1.65], [0.115, s * 0.07, 1.65], [0.117, s * 0.066, 1.61], [0.132, s * 0.016, 1.61], [0.13, s * 0.012, 1.65]];
    k.bent(lens, 0.0045, C.black);
    k.pipe([0.115, s * 0.07, 1.645], [0.02, s * 0.104, 1.635], 0.0045, C.black);
  }
  k.pipe([0.13, -0.014, 1.64], [0.13, 0.014, 1.64], 0.0045, C.black);
  // A mão esquerda descansa na prateleira e a direita segura o macarrão
  const grip: V3 = [0.3, -0.5, 1.58];
  for (const [elbow, hand] of [[[0.12, 0.27, 1.16], [0.38, 0.3, 1.02]], [[0.12, -0.36, 1.3], [grip[0] - 0.01, grip[1], grip[2]]]] as V3[][]) {
    const s = Math.sign(hand[1]);
    const cuff: V3 = [0.08, s * (s > 0 ? 0.235 : 0.295), s > 0 ? 1.22 : 1.325];
    k.pipe([0, s * 0.155, 1.375], cuff, 0.058, SHIRT);
    k.bent([cuff, elbow, hand], 0.036, SKIN);
    k.ball(hand, 0.05, SKIN);
  }
  const body = k.build(mats);
  body.rotation.y = Math.PI;
  body.position.copy(v([x, y, 0]));

  const foam = new Kit();
  foam.pipe([0, 0, 0], [0, 0, 0.62], 0.036, 0xe0262e, "matte", 16);
  foam.pipe([0, 0, -0.62], [0, 0, 0], 0.036, 0x2fb344, "matte", 16);
  const noodle = foam.build(mats);
  noodle.position.copy(v([x - grip[0], y - grip[1], grip[2]]));

  const group = new THREE.Group();
  group.add(body, noodle);
  /** 0 = vermelho para cima, 1 = verde para cima. */
  const signal = (go: number) => {
    noodle.rotation.x = Math.PI * go;
  };
  return { group, height: 2.4, signal };
}
