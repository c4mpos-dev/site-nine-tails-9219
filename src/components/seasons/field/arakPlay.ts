import { clamp01, ease, LYING, mix, SLOPED, span, toward, type Arena } from "./arena";
import { BRANCH, REEF_AT } from "./fields";
import type { V3 } from "./kit";
import { ARAK, type Arak } from "./robots";

/**
 * A jogada do Arak em 2025: preenche o mesmo galho do L1 ao L4. Vale para a página de temporadas e
 * para a página do robô; `t` vai de 0 a 1 e `gone` encolhe os corais, para a jogada poder recomeçar.
 */
export function arakPlay(a: Arena, ark: Arak) {
  const { spin } = a;
  const { corals, algae, markAt, algaeAt } = a.items;
  return (t: number, up: number, sunk: number, gone = 0) => {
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
      corals.set(id, [mix(held[0], tip[0], s), y, mix(held[2], tip[2], s) - (s < 1 ? drop : 0) - sunk * 2], spin, size * (1 - gone));
    });
    // A alga dessa face sai do caminho e rola pelo carpete
    const roll = span(t, 0.0, 0.13);
    if (roll > 0 && sunk === 0) {
      const [ax, ay, az] = algaeAt[0];
      algae.set(0, [ax + 0.5 * roll, ay + 1.9 * ease(roll), Math.max(0.205, az - 2.6 * roll * roll)]);
    }
  };
}
