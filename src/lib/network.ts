import { matches } from "@/content/matches";
import { teams } from "@/content/teams";
import { isDemoTeam, matchEvents, teamInfo } from "@/content/allies";

/** Uma equipe que já jogou com a Nine Tails ou contra ela, com o lugar dela no desenho. */
export type Node = {
  n: number;
  name: string;
  city: string;
  region: string;
  /** Partidas na mesma aliança e em alianças contrárias. */
  with: number;
  against: number;
  /** Vitórias jogando juntas. */
  won: number;
  matches: { id: string; label: string; where: string; ally: boolean; ours: number; theirs: number }[];
  x: number;
  y: number;
  r: number;
  /** Altura do número em relação ao centro; sem valor quando não cabe. */
  label?: number;
};
export type Region = { name: string; from: number; to: number; count: number };

const REGIONS: Record<string, string[]> = {
  Sudeste: ["São Paulo", "Rio de Janeiro", "Minas Gerais", "Espírito Santo"],
  Sul: ["Paraná", "Santa Catarina", "Rio Grande do Sul"],
  "Centro-Oeste": ["Mato Grosso", "Mato Grosso do Sul", "Goiás", "Distrito Federal"],
  Nordeste: ["Alagoas", "Bahia", "Ceará", "Maranhão", "Paraíba", "Pernambuco", "Piauí", "Rio Grande do Norte", "Sergipe"],
  Norte: ["Acre", "Amapá", "Amazonas", "Pará", "Rondônia", "Roraima", "Tocantins"],
};
/** Fora do Brasil e dos Estados Unidos, pelo estado ou província que o The Blue Alliance informa. */
const WORLD = ["Colima", "Nuevo León", "Valle del Cauca", "England", "New South Wales", "Western Australia", "Taipei Special Municipality", "Tainan Municipality", "Mendoza"];
const ORDER = ["Sudeste", "Sul", "Centro-Oeste", "Norte", "Nordeste", "Outros países", "Estados Unidos"];

const regionOf = (n: number) => {
  const state = teams[n]?.city.split(",").pop()?.trim() ?? "";
  return Object.entries(REGIONS).find(([, s]) => s.includes(state))?.[0] ?? (WORLD.includes(state) ? "Outros países" : "Estados Unidos");
};

export const SIZE = 1000;
export const RINGS = [1, 3, 10, 20];
/** Quanto mais partidas em comum, mais perto da raposa. */
export const ringOf = (total: number) => 445 - ((total - 1) / 20) ** 0.62 * 285;

export function network(): { nodes: Node[]; regions: Region[] } {
  const all = new Map<number, Node>();
  for (const [event, label, , allies, opponents, ours, theirs, result] of matches) {
    for (const [list, ally] of [[allies, true], [opponents, false]] as const) {
      for (const n of list) {
        if (isDemoTeam(n)) continue;
        const t = teamInfo(n);
        const node = all.get(n) ?? { n, name: t?.name ?? `Equipe ${n}`, city: t?.city ?? "", region: regionOf(n), with: 0, against: 0, won: 0, matches: [], x: 0, y: 0, r: 0 };
        node[ally ? "with" : "against"]++;
        if (ally && result === "W") node.won++;
        node.matches.push({ id: `${event}-${label.toLowerCase()}`, label, where: matchEvents[event]?.short ?? event, ally, ours, theirs });
        all.set(n, node);
      }
    }
  }

  // Cada região ganha uma fatia do círculo, conforme as equipes e as partidas que tem
  const GAP = 0.07;
  const weight = (g: Node[]) => 2 + g.reduce((s, x) => s + 0.55 + x.matches.length * 0.13, 0);
  const groups = ORDER.map((name) => [...all.values()].filter((x) => x.region === name)).filter((g) => g.length);
  const unit = (2 * Math.PI - GAP * groups.length) / groups.reduce((s, g) => s + weight(g), 0);
  let from = -Math.PI / 2 - 0.4;
  const regions: Region[] = [];
  for (const group of groups) {
    const to = from + weight(group) * unit;
    regions.push({ name: group[0].region, from, to, count: group.length });
    // Espalha quem está na mesma distância e depois afasta quem ficou encostado
    const spots = group
      .sort((a, b) => a.matches.length - b.matches.length || a.n - b.n)
      .map((node, i) => {
        const total = node.matches.length;
        const nudge = total === 1 ? [18, -16, 2][i % 3] : total === 2 ? [10, -10][i % 2] : 0;
        return { node, a: from + (to - from) * (((i * 0.618034) % 1) * 0.9 + 0.05), d: ringOf(total) + nudge, r: 7.5 + 3.4 * Math.sqrt(total) };
      });
    for (let step = 0; step < 240; step++) {
      for (const p of spots) {
        for (const q of spots) {
          if (p === q) continue;
          const dist = Math.hypot(p.d * Math.cos(p.a) - q.d * Math.cos(q.a), p.d * Math.sin(p.a) - q.d * Math.sin(q.a));
          const over = p.r + q.r + 5 - dist;
          if (over > 0) p.a += (Math.sign(p.a - q.a) || 1) * (over / p.d) * 0.3;
        }
        p.a = Math.min(to - p.r / p.d, Math.max(from + p.r / p.d, p.a));
      }
    }
    for (const { node, a, d, r } of spots) Object.assign(node, { x: Math.round(SIZE / 2 + d * Math.cos(a)), y: Math.round(SIZE / 2 + d * Math.sin(a)), r: Math.round(r * 10) / 10 });
    from = to + GAP;
  }
  const nodes = [...all.values()].sort((a, b) => b.matches.length - a.matches.length || a.n - b.n);
  // Número ao lado da bolinha só quando não encosta em outra bolinha nem em outro número
  const taken: [number, number][] = [];
  for (const x of nodes.filter((q) => q.matches.length >= 4)) {
    x.label = [-x.r - 8, x.r + 21].find((dy) => {
      const cy = x.y + dy - 7;
      const free = nodes.every((q) => q === x || Math.abs(q.x - x.x) > q.r + 26 || Math.abs(q.y - cy) > q.r + 10);
      return free && taken.every(([tx, ty]) => Math.abs(tx - x.x) > 56 || Math.abs(ty - cy) > 22) && Math.hypot(x.x - SIZE / 2, cy - SIZE / 2) > 100;
    });
    if (x.label !== undefined) taken.push([x.x, x.y + x.label - 7]);
  }
  return { nodes, regions };
}
