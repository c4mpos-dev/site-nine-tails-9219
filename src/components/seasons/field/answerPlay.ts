import * as THREE from "three";
import { clamp01, ease, mix, span, Y, type Arena } from "./arena";
import { CHARGE, CUBE_ROWS, DOOR_SLIDE, FIELDS } from "./fields";
import { rad, type V3 } from "./kit";
import { humanPlayer } from "./people";
import { PIVOT, track, type TheAnswer } from "./robots";

/**
 * A jogada do The Answer em 2023: busca o cubo com o jogador humano, volta de ré, entrega por cima e
 * sobe na charge station. Vale para a página de temporadas e para a página do robô; `t` vai de 0 a 1.
 * Na página do robô ele não sobe: `home`, de 0 a 1, o leva da grade de volta para buscar outro cubo.
 */
export function answerPlay(a: Arena, answer: TheAnswer) {
  const { spin } = a;
  const { cubes, cubeAt } = a.items;
  // A porta do lado vermelho, onde o The Answer busca o cubo
  const door = a.years[0].movers[a.years[0].movers.length - 1].o.children[1];
  const platform = a.years[0].movers[1].o.children[0];
  // Atrás dela fica o jogador humano, que sobe junto com a substation
  const human = humanPlayer(a.mats, [FIELDS[0].L + 0.42, 6.05]);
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

  return (t: number, up: number, home = 0) => {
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
    if (home > 0) {
      // O mesmo caminho da vinda, agora de frente, até o ponto em que a jogada começa
      const k = mix(1, 0.035, ease(home));
      const [at, along] = [back.getPointAt(k), back.getTangentAt(k)];
      const end = ease(span(home, 0.8, 1));
      ax = mix(at.x, L - 1.75, end);
      ay = mix(at.y, LANE, end);
      yaw = mix((Math.atan2(-along.y, -along.x) * 180) / Math.PI, 0, end);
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
    const swing = track([[0, 1.25], [0.3, 1.25], [0.342, pick], [0.468, pick], [0.51, 1.35], [0.575, 1.35], [0.665, rad(159)], [0.735, rad(159)], [0.785, 1.6]], t);
    const angle = mix(swing, 1.25, ease(span(home, 0, 0.3)));
    const reach = track([[0, 0.8], [0.3, 0.8], [0.342, 0.822], [0.468, 0.822], [0.51, 0.8], [0.655, 0.8], [0.695, 1.47], [0.728, 1.47], [0.762, 0.8]], t);
    answer.aim(PIVOT[0] + reach * Math.cos(angle), PIVOT[2] + reach * Math.sin(angle));

    const two = cubeAt.length;
    if (up <= 0) return cubes.hide(two);
    if (t < 0.44 || home > 0.5) return cubes.set(two, [L - 0.2, LANE, 1.095 - (1 - up) * 2.2]);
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
  };
}
