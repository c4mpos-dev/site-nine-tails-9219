import { createArena, ease, mix, noise, span, Y, type Arena } from "@/components/seasons/field/arena";
import { answerPlay } from "@/components/seasons/field/answerPlay";
import { arakPlay } from "@/components/seasons/field/arakPlay";
import { HUB, NOTES, SPEAKER } from "@/components/seasons/field/fields";
import { rad, type V3 } from "@/components/seasons/field/kit";
import { arak, garuttinho, GARUTTINHO_EXIT, HOPPER, pharaoh, PHARAOH_EXIT, predator, PREDATOR_EXIT, theAnswer, track } from "@/components/seasons/field/robots";

/**
 * Uma jogada curta de cada robô, para a página dele: vai, entrega e volta ao ponto de partida, de
 * onde recomeça sem corte. O tempo é em segundos. O Tank Tails tem o modelo próprio (TankTails3D).
 */
type View = { az: number; el: number; at: V3; box: V3 };
type Play = {
  year: number;
  /** Duração da volta inteira e o instante que serve de imagem parada. */
  cycle: number;
  still: number;
  draw: (s: number) => void;
  view: View | ((s: number) => View);
};
type Pose = { x: number; y: number; yaw: number };

/** Ponto preso ao robô, em coordenadas da quadra. */
const onRobot = (g: Pose, [dx, dy, dz]: V3): V3 => {
  const [c, s] = [Math.cos(rad(g.yaw)), Math.sin(rad(g.yaw))];
  return [g.x + dx * c - dy * s, g.y + dx * s + dy * c, dz];
};
const between = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

const answer = (a: Arena): Play => {
  const r = theAnswer(a.mats);
  a.scene.add(r.group);
  const play = answerPlay(a, r);
  const T: [number, number][] = [[0, 0.3], [2, 0.395], [3.6, 0.445], [4.4, 0.475], [9, 0.66], [11.8, 0.76]];
  const HOME = [11.9, 16.6];
  return {
    year: 0,
    cycle: 17,
    still: 10.4,
    draw: (s) => {
      let i = 1;
      while (i < T.length - 1 && s > T[i][0]) i++;
      play(mix(T[i - 1][1], T[i][1], span(s, T[i - 1][0], T[i][0])), 1, span(s, HOME[0], HOME[1]));
    },
    // A câmera depende só de onde o robô está, então vai e volta com ele
    view: () => {
      const k = span(r.group.position.x + 8.271, 1.87, 14.8);
      return {
        az: k < 0.5 ? mix(36, -14, ease(k * 2)) : mix(-14, -60, ease(k * 2 - 1)),
        el: k < 0.5 ? mix(23, 27, k * 2) : mix(27, 15, k * 2 - 1),
        at: [mix(1.7, 15.7, k), mix(4.3, 6.2, k), mix(0.85, 1.1, k)],
        box: [2.5, 2.7, 2.1],
      };
    },
  };
};

/** Uma note: no chão, dentro do robô, voando para o speaker e, no fim, outra cai no lugar. */
const noteTrip = (a: Arena, exit: V3) => (i: number, home: V3, g: Pose, s: number, grab: number, shoot: number, refill: number) => {
  const { notes } = a.items;
  const inside = onRobot(g, [0.05, 0, 0.38]);
  if (s < grab) return notes.set(i, home);
  if (s < shoot) return notes.set(i, between(home, inside, ease(span(s, grab, grab + 0.3))));
  const k = span(s, shoot, shoot + 0.65);
  if (k < 1) {
    const [x, y, z] = between(onRobot(g, exit), [SPEAKER.x, SPEAKER.y, SPEAKER.z], k);
    return notes.set(i, [x, y, z + 1.5 * k * (1 - k)], a.spin.setFromAxisAngle(Y, k * 9));
  }
  const f = span(s, refill, refill + 0.6);
  if (f <= 0) return notes.hide(i);
  notes.set(i, [home[0], home[1], home[2] + 2.6 * (1 - f * f)], undefined, Math.min(1, f * 5));
};

const garu = (a: Arena): Play => {
  const r = garuttinho(a.mats);
  a.scene.add(r.group);
  const trip = noteTrip(a, GARUTTINHO_EXIT);
  return {
    year: 1,
    cycle: 7,
    still: 3.8,
    // Sem swerve: vai reto até a note, volta de ré e lança por cima
    draw: (s) => {
      const g = { x: track([[0.4, 1.55], [1.8, 2.42], [2.3, 2.42], [3.7, 1.55]], s), y: 5.553, yaw: 0 };
      a.station(r, 1, g.x, g.y, g.yaw);
      trip(1, NOTES.wing[1], g, s, 1.65, 4, 5.4);
    },
    view: { az: 3, el: 27, at: [1.6, 5.5, 1.05], box: [3.1, 2.0, 2.2] },
  };
};

const pred = (a: Arena): Play => {
  const r = predator(a.mats);
  a.scene.add(r.group);
  const trip = noteTrip(a, PREDATOR_EXIT);
  return {
    year: 1,
    cycle: 9,
    still: 3.0,
    // De swerve, busca a note de um lado e depois a do outro
    draw: (s) => {
      const out = track([[0.4, 0], [1.5, 1], [1.8, 1], [2.9, 0], [3.9, 0], [5, -1], [5.3, -1], [6.4, 0]], s);
      const g = { x: 1.75 + 0.67 * Math.abs(out), y: 5.55 + 1.18 * out, yaw: 28 * out };
      a.station(r, 1, g.x, g.y, g.yaw);
      trip(2, NOTES.wing[2], g, s, 1.4, 3.1, 4.9);
      trip(0, NOTES.wing[0], g, s, 4.9, 6.6, 7.6);
    },
    view: { az: 2, el: 34, at: [1.65, 5.5, 0.95], box: [3.2, 3.4, 2.2] },
  };
};

const arakLoop = (a: Arena): Play => {
  const r = arak(a.mats);
  a.scene.add(r.group);
  const play = arakPlay(a, r);
  return {
    year: 2,
    cycle: 15,
    still: 11.6,
    draw: (s) => play(mix(0.13, 0.98, span(s, 0.4, 13)), 1, 0, s < 7 ? 1 - ease(span(s, 0, 0.4)) : ease(span(s, 14.4, 15))),
    view: { az: 14, el: 18, at: [5.2, 4.0, 0.98], box: [2.5, 1.5, 2.05] },
  };
};

const phar = (a: Arena): Play => {
  const r = pharaoh(a.mats);
  a.scene.add(r.group);
  const { fuel, fuelAt } = a.items;
  const SPOT = { x: 2.35, y: 2.55 };
  const yaw = (Math.atan2(HUB.y - SPOT.y, HUB.x - SPOT.x) * 180) / Math.PI;
  const RUN = 1.5;
  const place = (d: number): Pose => ({ x: SPOT.x + d * Math.cos(rad(yaw)), y: SPOT.y + d * Math.sin(rad(yaw)), yaw });
  const drive = (s: number) => track([[0.4, -RUN], [2.8, 0], [6.6, 0], [8.2, -RUN]], s);
  // O fuel no caminho do robô, e o instante em que o intake chega em cada um
  const balls = HOPPER.map((slot, i) => {
    const d = -RUN + 0.72 + (i * 1.02) / HOPPER.length;
    let grab = 0.4;
    while (grab < 2.8 && drive(grab) + 0.42 < d) grab += 0.01;
    return { slot, grab, floor: onRobot(place(d), [0, (noise(i, 5) - 0.5) * 0.44, 0.075]), shoot: 3.1 + (HOPPER.length - 1 - i) * 0.2 };
  });
  return {
    year: 3,
    cycle: 11,
    still: 4.6,
    draw: (s) => {
      const g = place(drive(s));
      a.station(r, 3, g.x, g.y, g.yaw);
      const from = onRobot(g, PHARAOH_EXIT);
      balls.forEach(({ slot, grab, floor, shoot }, i) => {
        const id = fuelAt.length + i;
        const again = 9 + i * 0.05;
        if (s < grab) return fuel.set(id, floor);
        if (s < shoot) {
          // Sobe pelos roletes da frente e cai na caçamba
          const k = span(s, grab, grab + 0.4);
          const [x, y, z] = between(floor, onRobot(g, slot), ease(k));
          return fuel.set(id, [x, y, z + 0.9 * k * (1 - k)]);
        }
        const fly = span(s, shoot, shoot + 0.95);
        if (fly < 1) {
          const [x, y, z] = between(from, [HUB.x + (noise(i) - 0.5) * 0.3, HUB.y + (noise(i, 2) - 0.5) * 0.3, HUB.z - 0.15], fly);
          return fuel.set(id, [x, y, z + 5.2 * fly * (1 - fly)]);
        }
        if (s < again) {
          // O hub devolve pelo outro lado
          const out = span(s, shoot + 1.15, shoot + 2.5);
          if (out <= 0) return fuel.hide(id);
          const lane = ((i % 4) - 1.5) * 0.27;
          const k = 1 - (1 - out) ** 2;
          const hop = Math.abs(Math.sin(out * 9)) * 0.16 * (1 - out) ** 2;
          const at: V3 = [mix(5.22, 5.75 + noise(i, 3) * 1.25, k), HUB.y + lane * (1 + 2.1 * k), 0.075 + 0.2 * (1 - k) ** 3 + hop];
          return fuel.set(id, at, undefined, 1 - ease(span(s, 8.5, 8.9)));
        }
        const f = span(s, again, again + 0.6);
        fuel.set(id, [floor[0], floor[1], floor[2] + 2.4 * (1 - f * f)], undefined, Math.min(1, f * 5));
      });
    },
    view: { az: -14, el: 25, at: [3.3, 2.9, 1.1], box: [4.9, 2.9, 2.7] },
  };
};

const PLAYS = { "the-answer": answer, garuttinho: garu, predator: pred, arak: arakLoop, pharaoh: phar } satisfies Record<string, (a: Arena) => Play>;
export type PlaySlug = keyof typeof PLAYS;

export async function createRobotPlay(host: HTMLElement, slug: PlaySlug, still: boolean, onLost: () => void) {
  const a = await createArena(host, onLost);
  const play = PLAYS[slug](a);
  a.years.forEach(({ i, root }) => (root.visible = i === play.year));
  a.surround(a.edges[play.year], a.edges[play.year], 0);
  Object.assign(a.frame, { w: 0.94, h: 0.9 });

  let clock = still ? play.still : 0;
  const draw = () => {
    a.elements(play.year, 0.85);
    play.draw(clock);
    const v = typeof play.view === "function" ? play.view(clock) : play.view;
    const shot = { az: rad(v.az), el: rad(v.el), at: a.spot(play.year, v.at), box: v.box };
    a.look(shot, shot, 0);
    a.renderer.render(a.scene, a.camera);
  };
  await a.renderer.compileAsync(a.scene, a.camera);
  a.watch(() => {}, draw);

  let raf = 0;
  let last = 0;
  const loop = (time: number) => {
    clock = (clock + Math.min(0.1, Math.max(0, (time - last) / 1000))) % play.cycle;
    last = time;
    draw();
    raf = requestAnimationFrame(loop);
  };
  // Só anima enquanto está na tela
  const io = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf);
    if (!e.isIntersecting || still) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  });
  io.observe(host);

  return {
    /** Para conferir um instante da jogada. */
    seek: (s: number) => {
      cancelAnimationFrame(raf);
      clock = s;
      draw();
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      a.dispose();
    },
  };
}
