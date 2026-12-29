import * as THREE from "three";
import { clamp01, createArena, ease, mix, span, type Shot } from "./arena";
import { teamNumber } from "./art";
import { BLUE, FIELDS, RED } from "./fields";
import { rad, type Materials } from "./kit";
import { arak, garuttinho, guest, pharaoh, predator, tankTails, theAnswer, type Robot } from "./robots";

/**
 * Uma partida na quadra do ano dela: as seis equipes entram com o número no bumper e as duas colunas
 * de placar sobem até o resultado. Ao trocar de partida, tudo afunda e a próxima quadra se monta.
 * Por onde cada robô andou ninguém registra, então eles só tomam posição; nada de jogada inventada.
 */
export type MatchOnField = {
  id: string;
  /** Posição do ano em FIELDS. */
  field: number;
  /** Robô da Nine Tails nesse evento. */
  robot: string;
  red: number[];
  blue: number[];
  redScore: number;
  blueScore: number;
  won: boolean;
};
export type MatchScene = { show: (m: MatchOnField) => void; turn: (dx: number) => void; dispose: () => void };

const US = 9219;
/** Onde cada aliança azul espera o começo, por ano: x e os três y. A vermelha é o outro lado da quadra. */
const STARTS: { x: number; y: number[] }[] = [
  { x: 1.95, y: [4.55, 2.75, 0.95] },
  { x: 1.6, y: [7.15, 5.55, 3.2] },
  { x: 6.95, y: [6.3, 4.03, 1.75] },
  { x: 3.3, y: [6.2, 4.03, 1.9] },
];
const REST = 0.85;

export async function createMatch(
  host: HTMLElement,
  { tags, scores, still, onLost }: { tags: HTMLElement[]; scores: HTMLElement[]; still: boolean; onLost: () => void },
): Promise<MatchScene> {
  const a = await createArena(host, onLost);
  const { mats, scene, fine } = a;
  const tank = await tankTails(a.clipped);
  const made = new Map<string, Robot>();

  const ours = (slug: string, color: number): Robot => {
    if (slug === "tank-tails") {
      tank.paint(color);
      return tank;
    }
    const key = `${slug}-${color}`;
    const old = made.get(key);
    if (old) return old;
    const build = { "the-answer": theAnswer, garuttinho, predator, arak, pharaoh }[slug] ?? predator;
    const r = build(mats, color);
    if (slug === "arak") (r as ReturnType<typeof arak>).lift(0.42);
    made.set(key, r);
    scene.add(r.group);
    r.group.visible = false;
    return r;
  };
  scene.add(tank.group);
  tank.group.visible = false;
  tank.pose(0);
  a.years.forEach(({ root }) => (root.visible = false));

  // As colunas do placar, atrás das paredes dos pilotos. A altura é proporcional aos pontos
  const columns = [BLUE, RED].map((color, i) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1, 3.4).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color, roughness: 0.45 }));
    o.position.set(i ? 9.55 : -9.55, 0, 0);
    o.castShadow = o.receiveShadow = true;
    scene.add(o);
    return o;
  });

  type Guest = { r: Robot; free: () => void };
  let cast: { r: Robot; side: number; slot: number; us: boolean }[] = [];
  let guests: Guest[] = [];
  const invite = (n: number, color: number, field: number, seed: number) => {
    const map = teamNumber(n);
    const number = a.solid({ map, roughness: 0.7, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m: Materials = { ...mats, art: { ...mats.art, number } };
    const r = guest(m, color, field, seed);
    scene.add(r.group);
    guests.push({
      r,
      free: () => {
        scene.remove(r.group);
        r.group.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
        map.dispose();
        number.dispose();
      },
    });
    return r;
  };
  const seat = (m: MatchOnField) => {
    guests.forEach((g) => g.free());
    guests = [];
    made.forEach((r) => (r.group.visible = false));
    tank.group.visible = false;
    cast = [m.blue, m.red].flatMap((teams, side) =>
      teams.map((n, slot) => {
        const color = side ? RED : BLUE;
        return { r: n === US ? ours(m.robot, color) : invite(n, color, m.field, n + slot), side, slot, us: n === US };
      }),
    );
  };

  // ───────────── O estado: a partida na tela e a que foi pedida ─────────────
  let shown: MatchOnField | null = null;
  let want: MatchOnField | null = null;
  let before = 0;
  let l = REST;
  let up = 0;
  let count = 0;
  let party = 0;
  const swing = { now: 0, to: 0, mouse: 0, lift: 0, tm: 0, tl: 0 };

  const enter = () => {
    const from = shown;
    shown = want!;
    seat(shown);
    up = count = party = 0;
    if (!from || from.field !== shown.field) {
      before = from?.field ?? shown.field;
      if (from) a.years[from.field].root.visible = false;
      l = shown.field ? -0.12 : -0.62;
    }
    if (still) {
      l = REST;
      up = count = party = 1;
    }
  };

  /** Anda o relógio; devolve se ainda há o que mexer. */
  const step = (dt: number) => {
    if (want && want !== shown) {
      if (!shown || still) enter();
      else {
        const leaving = want.field !== shown.field;
        count = Math.max(0, count - dt * 3.2);
        up = Math.max(0, up - dt * 2.6);
        party = 0;
        if (leaving && up < 0.6) l = Math.max(l, 1.7) + dt * 0.85;
        if (up <= 0 && count <= 0 && (!leaving || l > 2.2)) enter();
      }
      return true;
    }
    if (!shown) return false;
    l = Math.min(REST, l + dt * 0.75);
    if (l > 0.42) up = Math.min(1, up + dt * 0.95);
    if (up >= 1) count = Math.min(1, count + dt * 0.55);
    if (count >= 1) party = Math.min(1, party + dt * 0.7);
    return l < REST || up < 1 || count < 1 || (shown.won && party < 1);
  };

  const at = new THREE.Vector3();
  const draw = () => {
    if (!shown) return;
    const { field, blueScore, redScore, won } = shown;
    const f = FIELDS[field];
    a.elements(field, l);
    a.surround(a.edges[before], a.edges[field], ease(span(l, field ? -0.12 : -0.62, 0.3)));

    // Coluna: a mais alta chega a 3,4 m; a outra, na proporção
    const top = Math.max(1, blueScore, redScore);
    const climb = 1 - (1 - count) ** 3;
    [blueScore, redScore].forEach((score, i) => {
      const h = 0.05 + (3.4 * score * climb) / top;
      columns[i].scale.y = h;
      columns[i].visible = up > 0;
      scores[i].style.opacity = count > 0 ? "1" : "0";
      scores[i].firstElementChild!.textContent = String(Math.round(score * climb));
    });

    const s = STARTS[field];
    cast.forEach(({ r, side, slot, us }, i) => {
      const rise = span(up, slot * 0.16 + side * 0.08, slot * 0.16 + side * 0.08 + 0.5);
      const y = s.y[slot];
      const [px, py] = side ? [f.L - s.x, f.sym === "mirror" ? y : f.W - y] : [s.x, y];
      // Quem ganhou comemora como na arena: girando no lugar
      const spin = us && won ? 360 * ease(party) : 0;
      a.station(r, field, px, py, side * 180 + spin, rise);
      tags[i].style.opacity = rise > 0.7 ? "1" : "0";
    });

    const wide = a.frame.aspect > 1.2;
    const view: Shot = { az: rad(wide ? 16 : 52), el: rad(wide ? 34 : 38), at: at.set(0, wide ? 0.75 : 0.9, 0), box: wide ? [19.8, f.W, 2.5] : [20.4, f.W, 3.4] };
    const drift = (1 - ease(clamp01((l + 0.6) / (REST + 0.6)))) * 0.35;
    a.look(view, view, 0, swing.now + swing.mouse - drift, swing.lift);
    a.renderer.render(scene, a.camera);

    cast.forEach(({ r, us }, i) => a.pin(tags[i], at.copy(r.group.position).setY(r.group.position.y + (us ? 1.55 : 1.45))));
    columns.forEach((c, i) => a.pin(scores[i], at.set(c.position.x, c.scale.y + 0.25, 0)));
  };

  let raf = 0;
  let last = 0;
  const loop = (time: number) => {
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    const busy = step(dt);
    const chase = 1 - Math.exp(-dt * 7);
    swing.now = mix(swing.now, swing.to, chase);
    swing.mouse = mix(swing.mouse, swing.tm, chase);
    swing.lift = mix(swing.lift, swing.tl, chase);
    const moving = Math.abs(swing.to - swing.now) + Math.abs(swing.tm - swing.mouse) + Math.abs(swing.tl - swing.lift) > 0.0008;
    draw();
    raf = busy || moving ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };

  await a.renderer.compileAsync(scene, a.camera);
  a.watch(
    (w, h) => {
      const wide = w / h > 1.2;
      Object.assign(a.frame, { fx: 0.5, fy: 0.5, w: 0.95, h: wide ? 0.84 : 0.9 });
    },
    draw,
  );
  const onMove = (e: PointerEvent) => {
    swing.tm = rad(((e.clientX / window.innerWidth) * 2 - 1) * 4);
    swing.tl = -rad(((e.clientY / window.innerHeight) * 2 - 1) * 2);
    const r = host.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight) wake();
  };
  if (fine && !still) window.addEventListener("pointermove", onMove, { passive: true });

  return {
    show: (m) => {
      want = m;
      wake();
    },
    turn: (dx) => {
      swing.to -= dx * 0.006;
      wake();
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      a.dispose();
    },
  };
}
