import { createArena, ease, span, type Shot } from "@/components/seasons/field/arena";
import { answerPlay } from "@/components/seasons/field/answerPlay";
import { rad, type V3 } from "@/components/seasons/field/kit";
import { theAnswer } from "@/components/seasons/field/robots";

/**
 * A jogada do The Answer para a página dele. A primeira tomada imita o ângulo da foto do macarrão,
 * porque a cena entra por cima dela. `t` é o mesmo tempo da página de temporadas.
 */
const KEYS: { t: number; az: number; el: number; at: V3; box: V3 }[] = [
  { t: 0.38, az: -72, el: 9, at: [15.9, 6.25, 1.15], box: [1.6, 2.7, 2.1] },
  { t: 0.445, az: -62, el: 13, at: [15.8, 6.25, 1.1], box: [1.8, 2.7, 2.1] },
  { t: 0.53, az: -20, el: 26, at: [12.6, 5.9, 0.7], box: [4.2, 3, 2] },
  { t: 0.655, az: 38, el: 24, at: [1.7, 4.3, 0.85], box: [2.4, 2.2, 1.9] },
  { t: 0.76, az: 34, el: 24, at: [1.7, 4.2, 0.85], box: [2.4, 2.2, 1.9] },
  { t: 0.9, az: 26, el: 22, at: [2.8, 3.4, 0.7], box: [3.2, 2.4, 1.9] },
  { t: 1, az: 22, el: 20, at: [2.8, 3.4, 0.7], box: [3.2, 2.4, 1.9] },
];

export type AnswerScene = { draw: (t: number) => void; dispose: () => void };

export async function createAnswerScene(host: HTMLElement, onLost: () => void): Promise<AnswerScene> {
  const a = await createArena(host, onLost);
  const answer = theAnswer(a.mats);
  a.scene.add(answer.group);
  const play = answerPlay(a, answer);
  a.years.forEach(({ root }) => (root.visible = false));
  a.surround(a.edges[0], a.edges[0], 0);
  Object.assign(a.frame, { fx: 0.5, fy: 0.5, w: 0.94, h: 0.84 });

  const shots: (Shot & { t: number })[] = KEYS.map((k) => ({ t: k.t, az: rad(k.az), el: rad(k.el), at: a.spot(0, k.at), box: k.box }));
  let now = KEYS[0].t;
  const draw = (t: number) => {
    now = t;
    a.elements(0, 0.85);
    play(t, 1);
    let i = 0;
    while (i < shots.length - 2 && t > shots[i + 1].t) i++;
    a.look(shots[i], shots[i + 1], ease(span(t, shots[i].t, shots[i + 1].t)));
    a.renderer.render(a.scene, a.camera);
  };
  await a.renderer.compileAsync(a.scene, a.camera);
  a.watch(() => {}, () => draw(now));
  return { draw, dispose: a.dispose };
}
