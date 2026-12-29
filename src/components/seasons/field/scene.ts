import * as THREE from "three";
import { clamp01, createArena, ease, LYING, mix, noise, SLOPED, span, toward, Y, type Shot } from "./arena";
import { BRANCH, CHARGE, CUBE_ROWS, DOOR_SLIDE, FIELDS, HUB, NOTES, POLES, REEF_AT, SPEAKER } from "./fields";
import { C, Kit, rad, type V3 } from "./kit";
import { humanPlayer } from "./people";
import { ARAK, arak, garuttinho, GARUTTINHO_EXIT, HOPPER, PHARAOH_EXIT, pharaoh, PIVOT, PREDATOR_EXIT, predator, TANK, tankTails, theAnswer, track, type Robot } from "./robots";

/**
 * A quadra que muda de ano com a rolagem. Um número só, `u`, manda em tudo: cada temporada ocupa
 * duas unidades. Na primeira os elementos sobem do carpete e a câmera mostra a quadra inteira; na
 * segunda ela chega perto e os nossos robôs daquele ano jogam. Rolar para trás desfaz.
 */
export const LAST = 9;
/** Trecho de cada ano em que a jogada acontece. */
const PLAY = [0.88, 1.66];
/** Altura do nome em cima de cada robô, na ordem da fila. */
const HEAD = [1.3, 1.75, 0.95, 0.85, 1.35, 1.0];

type View = { az: number; el: number; at: V3; box: V3 };
type Key = View & { l: number };
/** Câmera de cada ano: a quadra inteira e as tomadas de perto (instante, alvo e o que precisa caber). */
const VIEWS: { wide: { az: number; el: number }; keys: Key[] }[] = [
  {
    wide: { az: 24, el: 36 },
    keys: [
      { l: 0.98, az: 42, el: 24, at: [1.7, 2.1, 0.65], box: [2.7, 2.6, 1.6] },
      { l: 1.09, az: 38, el: 24, at: [1.7, 2.1, 0.65], box: [2.7, 2.6, 1.6] },
      // O The Answer busca o cubo do outro lado, e a câmera volta com ele
      { l: 1.14, az: -34, el: 24, at: [15.4, 6.3, 1.0], box: [2.8, 2.4, 1.9] },
      { l: 1.25, az: -30, el: 24, at: [15.4, 6.3, 1.0], box: [2.8, 2.4, 1.9] },
      { l: 1.38, az: 40, el: 25, at: [1.9, 4.0, 0.8], box: [2.9, 2.6, 1.9] },
      { l: 1.48, az: 36, el: 25, at: [1.9, 3.9, 0.8], box: [2.9, 2.6, 1.9] },
      // E termina em cima da charge station
      { l: 1.57, az: 28, el: 23, at: [2.9, 3.0, 0.7], box: [3.6, 2.6, 1.9] },
      { l: 1.66, az: 24, el: 22, at: [2.9, 3.0, 0.7], box: [3.6, 2.6, 1.9] },
    ],
  },
  {
    wide: { az: -22, el: 36 },
    keys: [
      { l: 1.02, az: 24, el: 32, at: [1.7, 5.3, 0.95], box: [3.4, 3.4, 2.4] },
      { l: 1.66, az: 14, el: 33, at: [1.7, 5.5, 0.95], box: [3.4, 3.4, 2.4] },
    ],
  },
  {
    wide: { az: 26, el: 34 },
    keys: [
      { l: 1.05, az: 14, el: 20, at: [5.1, 4.0, 0.95], box: [2.9, 1.6, 2.0] },
      { l: 1.66, az: 6, el: 20, at: [5.1, 4.0, 0.95], box: [2.9, 1.6, 2.0] },
    ],
  },
  {
    wide: { az: -24, el: 37 },
    keys: [
      { l: 1.05, az: -14, el: 24, at: [4.1, 3.4, 0.95], box: [5.0, 3.4, 2.3] },
      { l: 1.66, az: -22, el: 24, at: [4.1, 3.4, 0.95], box: [5.0, 3.4, 2.3] },
    ],
  },
  { wide: { az: 14, el: 40 }, keys: [{ l: 0.95, az: 4, el: 24, at: [8.27, 3.5, 0.45], box: [12.2, 1.6, 1.6] }] },
];

export type FieldScene = { setTarget: (u: number, jump?: boolean) => void; dispose: () => void };
type Options = {
  /** Etiquetas em HTML: data-year (índice) com data-at ("x,y,z"), ou data-robot (posição em ROBOTS). */
  labels: HTMLElement[];
  still?: boolean;
  onLost: () => void;
};

export async function createField(host: HTMLElement, { labels, still, onLost }: Options): Promise<FieldScene> {
  const a = await createArena(host, onLost);
  const { mats, scene, art, spin, fine } = a;
  const { cones, cubes, notes, corals, algae, fuel, coneAt, cubeAt, noteAt, markAt, algaeAt, fuelAt } = a.items;
  const SHOTS = 44;

  // ───────────── Robôs, em ordem ─────────────
  const tank = await tankTails(a.clipped);
  const answer = theAnswer(mats);
  const garu = garuttinho(mats);
  const pred = predator(mats);
  const ark = arak(mats);
  const phar = pharaoh(mats);
  const robots: { r: Robot; year: number }[] = [
    { r: tank, year: 0 }, { r: answer, year: 0 }, { r: garu, year: 1 }, { r: pred, year: 1 }, { r: ark, year: 2 }, { r: phar, year: 3 },
  ];
  robots.forEach(({ r }) => scene.add(r.group));

  // O fim: os seis robôs em fila e uma vaga marcada para o próximo
  const vaga = new Kit();
  const LINE = { y: 3.3, x: [-5.0, -3.6, -1.75, -0.35, 1.5, 3.3, 5.1].map((x) => x + 8.27) };
  [-4.3, -1.05, 1.5, 3.3, 5.1].forEach((x, i) => vaga.art(String(2023 + i), [x + 8.27, LINE.y - 1.05, 0.006], 1.15, 0.45, -90, 90));
  for (let i = 0; i < 4; i++) {
    vaga.at(LINE.x[6], LINE.y, i * 90, () => {
      for (const d of [-0.4, -0.13, 0.13, 0.4]) vaga.box([0.5, d, 0.004], [0.05, 0.17, 0.006], C.white);
    });
  }
  const ending = a.solid({ vertexColors: true, roughness: 0.9, transparent: true });
  const endArt = Object.fromEntries([2023, 2024, 2025, 2026, 2027].map((y) => [y, new THREE.MeshStandardMaterial({ map: art[y], transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })]));
  const vagaGroup = vaga.build({ ...mats, matte: ending, art: endArt });
  vagaGroup.position.set(-FIELDS[4].L / 2, 0, FIELDS[4].W / 2);
  vagaGroup.traverse((o) => (o.castShadow = false));
  scene.add(vagaGroup);

  // ───────────── As jogadas, com t de 0 a 1 ─────────────
  // A porta do lado vermelho, onde o The Answer busca o cubo
  const door = a.years[0].movers[a.years[0].movers.length - 1].o.children[1];
  const platform = a.years[0].movers[1].o.children[0];
  // Atrás dela fica o jogador humano, que sobe junto com a substation
  const human = humanPlayer(mats, [FIELDS[0].L + 0.42, 6.05]);
  a.years[0].root.add(human.group);
  a.years[0].movers.push({ o: human.group, height: human.height, delay: 0.28 });
  const roll = new THREE.Quaternion();
  const SIDE = new THREE.Vector3(0, 0, 1);
  /** O The Answer: faixa em que busca o cubo, onde sobe na charge station e a prateleira alta. */
  const LANE = 6.06;
  const CLIMB = 3.15;
  const GOAL = { stop: 1.87, x: 0.365, z: 0.95 };
  // A volta, de ré: contorna a ponta da mureta e passa ao lado das peças do meio, sem encostar em nada
  const back = new THREE.CatmullRomCurve3(
    ([[FIELDS[0].L - 1.3, LANE], [12.55, LANE], [10.4, 5.86], [8.2, 5.62], [6.7, 5.16], [5.3, 4.6], [4.0, 4.5], [2.9, 4.45], [GOAL.stop, CUBE_ROWS[2]]] as const).map(([x, y]) => new THREE.Vector3(x, y, 0)),
    false,
    "centripetal",
  );
  const plays: ((t: number, up: number, sunk: number) => void)[] = [
    // 2023: o Tank Tails põe o cone na haste alta; o The Answer traz um cubo, entrega e sobe na charge station
    (t, up) => {
      const POLE = 0.37;
      const REST = 0.995;
      const first = clamp01(t / 0.34);
      const near = POLE + TANK.coneAhead;
      const x = track([[0, 2.42], [0.32, 2.42], [0.52, near], [0.72, near], [0.9, 2.42]], first);
      a.station(tank, 0, x, POLES[1], 180, up);
      tank.pose(first);
      const one = coneAt.length;
      if (first < TANK.drop) cones.hide(one);
      else {
        const fall = span(first, TANK.drop, TANK.drop + 0.07);
        cones.set(one, [POLE, POLES[1], mix(TANK.coneBase, REST, fall * fall) - (1 - up) * 1.4]);
      }

      // O jogador humano corre a porta para o lado; o braço já entra na altura da abertura e sai reto
      // O macarrão só vira para o verde com a garra já encaixada na peça; aí o robô pode sair com ela
      human.signal(ease(span(t, 0.402, 0.43)) - ease(span(t, 0.5, 0.525)));
      door.position.z = -DOOR_SLIDE * ease(span(t, 0.335, 0.362)) * (1 - ease(span(t, 0.5, 0.53)));

      // Tração comum: o corpo segue sempre a direção do movimento. Ele volta de ré e entrega por cima
      const L = FIELDS[0].L;
      let [ax, ay, yaw] = [track([[0, L - 1.75], [0.348, L - 1.75], [0.395, L - 0.84], [0.445, L - 0.84], [0.475, L - 1.3]], t), LANE, 0];
      if (t > 0.475 && t < 0.76) {
        const k = ease(span(t, 0.475, 0.66));
        const [at, along] = [back.getPointAt(k), back.getTangentAt(k)];
        [ax, ay, yaw] = [at.x, at.y, (Math.atan2(-along.y, -along.x) * 180) / Math.PI];
      } else if (t >= 0.76) {
        ax = track([[0.76, GOAL.stop], [0.785, 2.2], [0.88, 2.2], [0.965, CHARGE.x]], t);
        ay = track([[0.815, CUBE_ROWS[2]], [0.85, CLIMB]], t);
        yaw = track([[0.785, 0], [0.815, -90], [0.85, -90], [0.88, 0]], t);
      }
      a.station(answer, 0, ax, ay, yaw, up);

      // A plataforma cede para o lado do robô e nivela quando ele chega ao centro
      const on = t < 0.88 ? -9 : ax - CHARGE.x;
      const lean = rad(9) * ease(span(on, -0.8, -0.5)) * (1 - ease(span(on, -0.24, -0.03)));
      const [c, s] = [Math.cos(lean), Math.sin(lean)];
      platform.rotation.z = lean;
      platform.position.set(CHARGE.x - (c * CHARGE.x - s * 0.1), 0.1 - (s * CHARGE.x + c * 0.1), 0);
      if (on > -1.4) {
        const floor = (d: number) => Math.max(0, 0.23 * clamp01((0.965 - Math.abs(d)) / 0.355) + (Math.abs(d) < 0.965 ? d * Math.tan(lean) : 0));
        const [rear, front] = [floor(on - 0.27), floor(on + 0.27)];
        answer.group.position.y += Math.max((rear + front) / 2, floor(on) - 0.035);
        answer.group.rotation.z = Math.atan2(front - rear, 0.54);
      }

      // Braço em ângulo e alcance, medidos no pivô: 90 graus é para cima, mais que isso é para trás
      const pick = Math.atan2(0.49, 0.66);
      const angle = track([[0, 1.25], [0.3, 1.25], [0.342, pick], [0.468, pick], [0.51, 1.35], [0.575, 1.35], [0.665, rad(159)], [0.735, rad(159)], [0.785, 1.6]], t);
      const reach = track([[0, 0.8], [0.3, 0.8], [0.342, 0.822], [0.468, 0.822], [0.51, 0.8], [0.655, 0.8], [0.695, 1.47], [0.728, 1.47], [0.762, 0.8]], t);
      answer.aim(PIVOT[0] + reach * Math.cos(angle), PIVOT[2] + reach * Math.sin(angle));

      const two = cubeAt.length;
      if (up <= 0) return cubes.hide(two);
      if (t < 0.44) return cubes.set(two, [L - 0.2, LANE, 1.095 - (1 - up) * 2.2]);
      // Preso na garra, o cubo gira junto com o braço
      const [ca, sa] = [Math.cos(angle), Math.sin(angle)];
      const [u, w] = [reach + 0.031, -0.092 * (1 - ease(span(t, 0.475, 0.55)))];
      const ahead = PIVOT[0] + u * ca - w * sa;
      const held: V3 = [ax + ahead * Math.cos(rad(yaw)), ay + ahead * Math.sin(rad(yaw)), PIVOT[2] + u * sa + w * ca];
      const drop = span(t, 0.705, 0.73);
      spin.setFromAxisAngle(Y, rad(yaw)).multiply(roll.setFromAxisAngle(SIDE, mix(angle - pick, Math.PI / 2, ease(drop))));
      if (drop > 0) {
        const from = GOAL.stop + PIVOT[0] + 1.501 * Math.cos(rad(159));
        cubes.set(two, [mix(from, GOAL.x, ease(drop)), CUBE_ROWS[2], mix(PIVOT[2] + 1.501 * Math.sin(rad(159)), GOAL.z, drop * drop) - (1 - up) * 1.6], spin);
      } else cubes.set(two, [held[0], held[1], held[2] - (1 - up) * 1.6], spin);
    },
    // 2024: o Garuttinho abre a jogada e o Predator, de swerve, faz a mesma coisa mais rápido
    (t, up, sunk) => {
      type Run = { x: number; y: number; yaw: number; height: number };
      const inside = (g: Run, dx: number, dz: number): V3 => [g.x + Math.cos(rad(g.yaw)) * dx, g.y + Math.sin(rad(g.yaw)) * dx, dz - (1 - up) * g.height];
      const shot = (g: Run, exit: V3, i: number, from: number, home: V3 | null, grab: number, pace = 0.1) => {
        const s = span(t, from, from + pace);
        if (s >= 1) return notes.hide(i);
        if (s > 0) {
          const b = inside(g, exit[0], exit[2]);
          spin.setFromAxisAngle(Y, s * 9);
          return notes.set(i, [mix(b[0], SPEAKER.x, s), mix(b[1], SPEAKER.y, s), mix(b[2], SPEAKER.z, s) + 1.5 * s * (1 - s)], spin);
        }
        if (home && t < grab) return; // ainda no chão, quem cuida é a entrada das peças
        const k = home ? span(t, grab, grab + 0.04) : 1;
        const p = inside(g, 0.05, 0.38);
        const h = home ?? p;
        notes.set(i, [mix(h[0], p[0], k), mix(h[1], p[1], k), mix(h[2], p[2], k)]);
      };
      const one: Run = {
        x: track([[0, 1.55], [0.1, 1.55], [0.24, 2.4], [0.44, 2.4], [0.56, 2.25]], t),
        y: track([[0, 5.55], [0.1, 5.55], [0.24, 4.1], [0.44, 4.1], [0.56, 3.6]], t),
        yaw: track([[0, 0], [0.24, 0], [0.34, -30], [0.44, -30], [0.56, 0]], t),
        height: garu.height,
      };
      const two: Run = {
        x: track([[0, 1.9], [0.3, 1.9], [0.44, 1.75], [0.5, 1.75], [0.62, 2.4], [0.74, 2.4], [0.84, 2.42]], t),
        y: track([[0, 7.25], [0.3, 7.25], [0.44, 5.55], [0.74, 5.55], [0.84, 6.73]], t),
        yaw: track([[0, -40], [0.3, -40], [0.44, 0], [0.74, 0], [0.84, 28]], t),
        height: pred.height,
      };
      a.station(garu, 1, one.x, one.y, one.yaw, up);
      a.station(pred, 1, two.x, two.y, two.yaw, up);
      if (sunk > 0 && t < 1) return;
      const n = noteAt.length;
      if (up <= 0) return [n, n + 1].forEach((i) => notes.hide(i));
      shot(one, GARUTTINHO_EXIT, n, 0.05, null, 0);
      shot(one, GARUTTINHO_EXIT, 0, 0.35, NOTES.wing[0], 0.21);
      shot(two, PREDATOR_EXIT, n + 1, 0.46, null, 0);
      shot(two, PREDATOR_EXIT, 1, 0.65, NOTES.wing[1], 0.585);
      shot(two, PREDATOR_EXIT, 2, 0.88, NOTES.wing[2], 0.815);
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
      a.station(ark, 2, x, y, 180, up);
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
      a.station(phar, 3, x, y, yaw, up);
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

  // ───────────── Câmera ─────────────
  type Keyed = Shot & { u: number };
  const shots: Keyed[] = VIEWS.flatMap(({ wide, keys }, i) => {
    const { L, W } = FIELDS[i];
    const all = { az: rad(wide.az), el: rad(wide.el), at: new THREE.Vector3(0, 0.4, 0), box: [L + 0.6, W, 1.6] as V3 };
    return [
      { u: 2 * i + 0.12, ...all },
      { u: 2 * i + 0.6, ...all, az: all.az + rad(wide.az > 0 ? 7 : -7) },
      ...keys.map((k) => ({ u: 2 * i + k.l, az: rad(k.az), el: rad(k.el), at: a.spot(i, k.at), box: k.box })),
    ];
  });
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const setCamera = (u: number) => {
    let i = 0;
    while (i < shots.length - 2 && u > shots[i + 1].u) i++;
    const [s, e] = [shots[i], shots[i + 1]];
    a.look(s, e, ease(span(u, s.u, e.u)), rad(mouse.x * 5), -rad(mouse.y * 3));
  };

  const tags = labels.map((el) => {
    const year = Number(el.dataset.year);
    const robot = el.dataset.robot === undefined ? undefined : robots[Number(el.dataset.robot)];
    return { el, year: robot?.year ?? year, robot, at: robot ? new THREE.Vector3() : a.spot(year, (el.dataset.at ?? "0,0,0").split(",").map(Number) as V3) };
  });

  const draw = (u: number) => {
    const active = Math.max(0, Math.min(4, Math.floor((u + 0.25) / 2)));
    a.years.forEach(({ i }) => {
      const l = u - 2 * i;
      const sunk = a.elements(i, l);
      if (sunk === null) return;
      const start = i ? -0.12 : -0.62;
      const on = span(l, start + 0.45, start + 0.75) * (1 - span(l, 1.72, 1.94));
      plays[i](span(l, PLAY[0], PLAY[1]), on, sunk);
    });

    // A fila do fim
    const end = span(u, 8.0, 8.7);
    robots.forEach(({ r, year }, i) => {
      if (u > 7.98) {
        if (r === tank) tank.pose(0);
        if (r === answer) answer.aim(0.22, 1.42);
        if (r === ark) ark.lift(ARAK.rest);
        a.station(r, 4, LINE.x[i], LINE.y, -90, span(end, i * 0.1, i * 0.1 + 0.4));
      } else if (!a.years[year].root.visible) r.group.visible = false;
    });
    const mark = span(u, 8.1, 8.6);
    vagaGroup.visible = mark > 0;
    ending.opacity = mark;
    Object.values(endArt).forEach((m) => (m.opacity = mark));

    const turn = Math.max(0, Math.min(3.999, (u - 1.75) / 2));
    const e = Math.floor(turn);
    a.surround(a.edges[e], a.edges[e + 1], ease(clamp01((turn - e) * 4)));

    setCamera(u);
    a.renderer.render(scene, a.camera);

    for (const { el, year, robot, at } of tags) {
      const l = u - 2 * year;
      const show = !still && (robot ? (l > 0.92 && l < 1.7) || u > 8.75 : year === active && l > (year ? 0.4 : -0.05) && l < 0.82);
      el.style.opacity = show ? "1" : "0";
      if (robot) at.copy(robot.r.group.position).setY(HEAD[robots.indexOf(robot)] + Math.max(0, robot.r.group.position.y));
      a.pin(el, at);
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

  await a.renderer.compileAsync(scene, a.camera);
  a.watch(
    (w) => {
      const wide = w >= 1024;
      a.frame.fx = wide && !still ? 0.68 : 0.5;
      a.frame.fy = still ? 0.5 : wide ? 0.53 : 0.37;
      a.frame.w = wide && !still ? 0.62 : 0.96;
      a.frame.h = still ? 0.7 : wide ? 0.72 : 0.42;
    },
    () => draw(now),
  );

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
      window.removeEventListener("pointermove", onMove);
      a.dispose();
    },
  };
}
