import { C, Kit, type V3 } from "./kit";

/**
 * As quadras de 2023 a 2026, em metros, a partir dos manuais oficiais da FIRST e das posições dos
 * AprilTags publicadas pela WPILib. Cada função desenha só o lado azul; o vermelho é o mesmo desenho
 * espelhado (2023 e 2024) ou girado (2025 e 2026), como na quadra de verdade.
 */
export const BLUE = 0x1b45c9;
export const RED = 0xcb1720;
export const PIECES = { cone: 0xf6b800, cube: 0x7a35c4, note: 0xff4d14, coral: 0xf4f3ee, algae: 0x4cc3b1, fuel: 0xffc60a };
const REEF = 0x9a35ad;
const TAPE = 0.05;

type Side = { own: number; other: number };
type Part = { height: number; delay: number; draw: (k: Kit, s: Side) => void };
export type Field = {
  L: number;
  W: number;
  sym: "mirror" | "turn";
  /** Até onde vai a mureta de cada lado, medido do meio, e a parede dos pilotos do lado azul. */
  rails: { far: number; near: number };
  wall: [number, number];
  tape: (k: Kit, s: Side) => void;
  parts: Part[];
  /** Elementos únicos, no meio da quadra. */
  middle?: Part[];
};

const line = (k: Kit, a: [number, number], b: [number, number], color: number) =>
  k.bar([a[0], a[1], 0.004], [b[0], b[1], 0.004], TAPE, color, "matte", 0.006);
const path = (k: Kit, pts: [number, number][], color: number) => pts.slice(1).forEach((p, i) => line(k, pts[i], p, color));
const hexagon = (x: number, y: number, apothem: number): [number, number][] =>
  Array.from({ length: 6 }, (_, i) => {
    const a = ((30 + 60 * i) * Math.PI) / 180;
    const r = apothem / Math.cos(Math.PI / 6);
    return [x + r * Math.cos(a), y + r * Math.sin(a)];
  });

// ───────────── 2023 · CHARGED UP ─────────────
export const CUBE_ROWS = [1.071, 2.748, 4.424];
export const POLES = CUBE_ROWS.flatMap((y) => [y - 0.559, y + 0.559]);

const grid: Part = {
  height: 1.35,
  delay: 0,
  draw: (k, { own }) => {
    const F = 1.38; // face da frente
    // Três grades lado a lado; a do meio, da coopertition, tem painéis pretos
    const bays: [number, number, number][] = [
      [0.04, 0.836, own], [1.306, 1.905, own],
      [1.915, 2.513, C.dark], [2.983, 3.58, C.dark],
      [3.59, 4.189, own], [4.659, 5.46, own],
    ];
    for (const [y0, y1, color] of bays) {
      k.panel([[0.97, y0, 0.02], [0.97, y1, 0.02], [0.12, y1, 0.615], [0.12, y0, 0.615]], color);
      k.panel([[0.985, y0, 0.0], [0.985, y1, 0.0], [0.135, y1, 0.595], [0.135, y0, 0.595]], C.steel, "metal");
    }
    for (const y of [0.03, 0.836, 1.306, 1.91, 2.513, 2.983, 3.585, 4.189, 4.659, 5.47]) {
      k.box([(F + 0.1) / 2, y, 0.065], [F - 0.1, 0.05, 0.13], C.alu, "metal");
      k.box([F, y, 0.065], [0.02, 0.055, 0.135], C.black);
      k.bar([0.1, y, 0.02], [0.1, y, 0.94], 0.05, C.alu, "metal");
      k.bar([0.95, y, 0.05], [0.12, y, 0.63], 0.04, C.alu, "metal");
    }
    for (const y of POLES) {
      for (const [x, top] of [[F - 0.58, 0.87], [F - 1.01, 1.17]]) {
        k.pipe([x, y, 0], [x, y, top], 0.021, C.alu, "metal", 12);
        k.pipe([x, y, top - 0.09], [x, y, top - 0.01], 0.0225, C.white, "matte", 12);
        k.ball([x, y, top - 0.012], 0.021, C.black);
      }
      // Lâmina transparente entre a haste do meio e a de cima
      k.panel([[F - 0.6, y, 0.16], [F - 1.0, y, 0.44], [F - 1.0, y, 0.78], [F - 0.6, y, 0.5]], C.clear, "glass");
    }
    for (const y of CUBE_ROWS) {
      const half = 0.235;
      for (const [front, top] of [[F - 0.36, 0.6], [F - 0.8, 0.9]]) {
        const back = front - 0.43;
        const shelf = top - 0.08;
        k.box([(front + back) / 2, y, shelf], [0.43, half * 2, 0.012], C.sheet);
        for (const s of [-half, half]) k.panel([[front, y + s, 0.1], [back, y + s, 0.1], [back, y + s, top], [front, y + s, top]], C.clear, "glass");
        k.panel([[front, y - half, 0.1], [front, y + half, 0.1], [front, y + half, top], [front, y - half, top]], C.clear, "glass");
        for (const s of [-half, half]) {
          k.bar([front, y + s, 0], [front, y + s, top], 0.026, C.alu, "metal");
          k.bar([front, y + s, top], [back, y + s, top], 0.018, C.alu, "metal");
        }
        k.bar([front, y - half, top], [front, y + half, top], 0.018, C.alu, "metal");
        k.bar([front, y - half, shelf], [front, y + half, shelf], 0.022, C.alu, "metal");
      }
      k.tag([F - 0.345, y, 0.4], 0, 0.22);
    }
    k.panel([[0.1, 0.03, 0.92], [0.1, 5.47, 0.92], [0.02, 5.47, 1.23], [0.02, 0.03, 1.23]], C.clear, "glass");
    k.bar([0.1, 0.03, 0.92], [0.1, 5.47, 0.92], 0.035, C.alu, "metal");
    k.panel([[0.05, 5.5, 0], [1.3, 5.5, 0], [1.3, 5.5, 0.32], [0.3, 5.5, 1.3], [0.05, 5.5, 1.3]], C.clear, "glass");
    k.box([1.405, 2.75, 0.004], [TAPE, 5.48, 0.008], own);
  },
};

/** Charge station: a plataforma prateada que balança, com a arte do jogo em cima. */
export const CHARGE = { x: 3.945, y: 2.748 };
const charge: Part = {
  height: 0.35,
  delay: 0.12,
  draw: (k) => {
    k.at(CHARGE.x, CHARGE.y, 0, () => {
      const [hx, hy, top] = [0.61, 1.22, 0.23];
      k.box([0, 0, 0.09], [1.0, 2.36, 0.05], C.steel, "metal");
      k.box([0, 0, top - 0.02], [hx * 2, hy * 2, 0.035], C.sheet, "metal");
      for (const s of [-1, 1]) {
        k.panel([[s * hx, -hy, top], [s * hx, hy, top], [s * 0.965, hy, 0.005], [s * 0.965, -hy, 0.005]], C.sheet, "metal");
        k.box([s * (hx - 0.03), 0, top + 0.002], [0.06, hy * 2, 0.012], C.dark);
        k.panel([[-hx, s * hy, top], [hx, s * hy, top], [0.9, s * hy, 0.02], [-0.9, s * hy, 0.02]], C.steel, "metal");
        for (let i = -2; i <= 2; i++) k.bar([s * (hx + 0.01), i * 0.48, top], [s * 0.96, i * 0.48, 0.008], 0.014, C.steel, "metal", 0.006);
      }
      // Estrutura visível pela chapa de cima
      for (let i = -3; i <= 3; i++) k.box([0, i * 0.36, top + 0.001], [hx * 2 - 0.14, 0.035, 0.004], C.steel, "metal");
      for (const x of [-0.27, 0.27]) k.box([x, 0, top + 0.001], [0.035, hy * 2 - 0.1, 0.004], C.steel, "metal");
      k.art("charged", [0, 0, top + 0.008], 1.55, 0.73, 0, 90);
    });
  },
};

const barrier: Part = {
  height: 0.4,
  delay: 0.2,
  draw: (k) => {
    k.box([2.25, 5.52, 0.004], [2.24, 0.41, 0.008], C.steel, "metal");
    k.box([2.25, 5.52, 0.155], [2.22, 0.014, 0.31], C.clear, "glass");
    k.box([2.25, 5.52, 0.3], [2.22, 0.018, 0.045], C.white);
    k.bar([1.15, 5.47, 0.05], [3.35, 5.47, 0.05], 0.05, C.alu, "metal");
    k.bar([1.15, 5.57, 0.05], [3.35, 5.57, 0.05], 0.05, C.alu, "metal");
  },
};

/** Porta de correr da substation dupla: corre por fora dos montantes, no trilho de cima e no de baixo. */
const door = (k: Kit, y: number) => {
  k.box([0.392, y, 1.15], [0.012, 0.58, 0.4], C.dark);
  k.bar([0.402, y - 0.24, 1.06], [0.402, y - 0.24, 1.24], 0.018, C.alu, "metal");
};
/** Esta fica separada porque o jogador humano a abre para o The Answer: é o último item de `parts`. */
const slidingDoor: Part = { height: 2.2, delay: 0.28, draw: (k) => door(k, 6.0) };
/** Quanto ela corre para abrir, até a frente do vão do meio. */
export const DOOR_SLIDE = 0.75;

const substations: Part = {
  height: 2.2,
  delay: 0.28,
  draw: (k, { other }) => {
    // Dupla: na linha da parede, com duas portas de correr
    const x = 0.36;
    for (const y of [5.6, 6.35, 7.15, 7.95]) {
      k.bar([x, y, 0], [x, y, 1.98], 0.045, C.alu, "metal");
      k.bar([0.02, y, 0.95], [x, y, 0.95], 0.03, C.alu, "metal");
    }
    for (const z of [0.05, 0.95, 1.35, 1.98]) k.bar([x, 5.6, z], [x, 7.95, z], 0.04, C.alu, "metal");
    k.box([x, 6.775, 0.5], [0.012, 2.33, 0.88], C.clear, "glass");
    k.box([x, 6.775, 1.66], [0.012, 2.33, 0.6], C.clear, "glass");
    k.box([0.18, 6.775, 0.965], [0.36, 2.33, 0.02], C.sheet, "metal");
    door(k, 7.55);
    k.tag([x + 0.03, 6.75, 0.7], 0, 0.24);
    // Simples: na linha da mureta, com a rampa por onde a peça desliza
    for (const px of [0.05, 0.94, 1.83, 2.68]) k.bar([px, 8.01, 0], [px, 8.01, 2.08], 0.045, C.alu, "metal");
    for (const z of [0.05, 0.69, 1.2, 2.08]) k.bar([0.05, 8.01, z], [2.68, 8.01, z], 0.04, C.alu, "metal");
    k.mesh([0.05, 8.01], [2.68, 8.01], 1.2, 2.08, 0.11);
    k.box([1.36, 8.01, 0.36], [2.6, 0.012, 0.6], C.clear, "glass");
    k.panel([[1.95, 8.0, 0.69], [2.6, 8.0, 0.69], [2.6, 8.45, 1.2], [1.95, 8.45, 1.2]], C.dark);
    k.box([1.36, 8.035, 1.19], [2.6, 0.02, 0.05], other);
  },
};

const chargedUp: Field = {
  L: 16.542, W: 8.014, sym: "mirror",
  rails: { far: 5.59, near: 8.27 }, wall: [0, 5.5],
  tape: (k, { own, other }) => {
    path(k, [[4.91, 0.03], [4.91, 4.02], [3.36, 4.02], [3.36, 5.5]], own);
    path(k, [[3.36, 5.6], [3.36, 6.76], [6.71, 6.76], [6.71, 8]], other);
    for (const y of STAGED.y) {
      line(k, [STAGED.x - 0.05, y], [STAGED.x + 0.05, y], C.black);
      line(k, [STAGED.x, y - 0.05], [STAGED.x, y + 0.05], C.black);
    }
  },
  parts: [grid, charge, barrier, substations, slidingDoor],
};
export const STAGED = { x: 7.068, y: [0.919, 2.138, 3.358, 4.577] };

// ───────────── 2024 · CRESCENDO ─────────────
export const SPEAKER = { x: 0.2, y: 5.548, z: 2.05 };
export const NOTES = {
  wing: [4.106, 5.553, 7.001].map((y): V3 => [2.896, y, 0.025]),
  middle: [0.753, 2.429, 4.106, 5.782, 7.458].map((y): V3 => [8.27, y, 0.025]),
};

const speaker: Part = {
  height: 2.75,
  delay: 0,
  draw: (k, { own }) => {
    k.at(0, SPEAKER.y, 0, () => {
      // Subwoofer
      const base: [number, number][] = [[0, -0.92], [0.92, -0.52], [0.92, 0.52], [0, 0.92]];
      k.prism(base, 0, 0.21, C.black);
      const [a, b, c, d] = base.map(([x, y]): V3 => [x, y, 0.21]);
      const l: V3 = [0.02, -0.2, 0.94];
      const r: V3 = [0.02, 0.2, 0.94];
      k.panel([b, c, r, l], C.white);
      k.panel([a, b, l], own);
      k.panel([d, c, r], own);
      const tilt = (Math.atan2(0.9, 0.73) * 180) / Math.PI;
      k.art("volume", [0.555, 0, 0.525], 0.72, 0.72, 0, tilt);
      // Painel preto com os dois marcadores
      k.box([-0.02, 0, 1.45], [0.04, 1.24, 1.06], C.black);
      k.tag([0.012, 0, 1.45], 0, 0.26);
      k.tag([0.012, -0.565, 1.45], 0, 0.26);
      // Boca e cobertura prateada, que avança 46 cm para dentro da quadra
      const w = 0.6;
      const side: [number, number][] = [[0.46, 2.11], [0.46, 2.22], [0.08, 2.62], [-0.75, 2.62], [-0.95, 2.4], [-0.95, 1.98], [0, 1.98]];
      for (const s of [-w, w]) k.panel(side.map(([x, z]): V3 => [x, s, z]), C.sheet, "metal");
      const roof = side.slice(0, 5);
      roof.slice(1).forEach(([x, z], i) => k.panel([[roof[i][0], -w, roof[i][1]], [roof[i][0], w, roof[i][1]], [x, w, z], [x, -w, z]], C.sheet, "metal"));
      k.panel([[0.45, -w, 2.115], [0.45, w, 2.115], [-0.2, w, 2.3], [-0.2, -w, 2.3]], C.dark);
      k.bar([0.0, -w, 1.98], [0.0, w, 1.98], 0.04, C.alu, "metal");
      k.box([0.468, 0, 2.165], [0.012, 0.8, 0.045], 0xfff3d6);
      for (const s of [-1, 1]) {
        // Asas na cor da aliança
        k.panel([[0.4, s * w, 2.3], [0.02, s * w, 2.58], [0.02, s * 1.5, 1.98], [0.05, s * w, 1.9]], own);
        k.bar([-0.95, s * w, 0], [-0.95, s * w, 2.0], 0.04, C.alu, "metal");
        k.bar([-0.95, s * w, 1.98], [0, s * w, 1.98], 0.04, C.alu, "metal");
      }
      k.box([-0.5, 0, 0.35], [0.7, 0.95, 0.55], 0x8a6242);
    });
  },
};

const amp: Part = {
  height: 1.7,
  delay: 0.12,
  draw: (k, { own }) => {
    k.at(1.842, 8.211, -90, () => {
      // Aqui x aponta para dentro da quadra
      const [h, half] = [1.25, 0.62];
      k.box([0, 0, 0.33], [0.05, half * 2, 0.66], own);
      k.box([0, 0, (1.12 + h) / 2], [0.05, half * 2, h - 1.12], own);
      for (const s of [-1, 1]) k.box([0, s * (0.305 + half) / 2, 0.89], [0.05, half - 0.305, 0.46], own);
      k.box([-0.1, 0, 0.89], [0.02, 0.61, 0.46], C.dark);
      k.box([-0.24, 0, 1.0], [0.42, half * 2 - 0.05, 0.5], C.steel, "metal");
      k.tag([0.03, 0, 1.36], 0, 0.22);
      k.pipe([-0.24, 0, 1.25], [-0.24, 0, 1.58], 0.03, C.alu, "metal");
      for (const s of [-1, 1]) k.pipe([-0.24, s * 0.5, 1.25], [-0.24, s * 0.5, 1.42], 0.035, s > 0 ? own : 0xffb03a);
    });
  },
};
export const HIGH_NOTES = [0, 1, 2].map((i): V3 => [1.842, 8.451, 1.28 + i * 0.05]);

/** Cantos por onde entram as peças: 2024 (um por parede) e 2025 (dois por parede). */
const corner = (k: Kit, x: number, y: number, yaw: number, wide: number, draw: (half: number) => void) =>
  k.at(x, y, yaw, () => {
    const h = wide / 2;
    for (const s of [-h, -h / 3, h / 3, h]) k.bar([0, s, 0], [0, s, s === h || s === -h ? 2.05 : 0.93], 0.045, C.alu, "metal");
    for (const z of [0.04, 0.93, 1.13, 2.05]) k.bar([0, -h, z], [0, h, z], 0.04, C.alu, "metal");
    k.box([0, 0, 0.48], [0.012, wide, 0.86], C.clear, "glass");
    k.box([0, 0, 1.6], [0.012, wide, 0.88], C.clear, "glass");
    draw(h);
  });

const source: Part = {
  height: 2.15,
  delay: 0.2,
  draw: (k, { other }) =>
    corner(k, 0.95, 0.543, 60, 2.16, (h) => {
      k.panel([[0.0, -h, 0.94], [0.0, h, 0.94], [-0.42, h, 1.45], [-0.42, -h, 1.45]], C.steel, "metal");
      k.box([0.012, 0, 0.99], [0.01, h * 2, 0.07], other);
      for (const s of [-0.55, 0.55]) k.tag([0.03, s * 1.15, 1.36], 0, 0.22);
    }),
};
/** As notes que esperam na rampa da source. */
export const SOURCE_NOTES: V3[] = Array.from({ length: 10 }, (_, i) => {
  const along = -0.8 + (i % 5) * 0.4;
  const back = 0.16 + Math.floor(i / 5) * 0.2;
  const [cx, sx] = [Math.cos(Math.PI / 3), Math.sin(Math.PI / 3)];
  return [0.95 - back * cx - along * sx, 0.543 - back * sx + along * cx, 1.0 + back * 1.21 + 0.03];
});

export const STAGE = { x: 4.868, y: 4.106 };
const stage: Part = {
  height: 2.4,
  delay: 0.3,
  draw: (k, { own }) => {
    k.at(STAGE.x, STAGE.y, 0, () => {
      const R = 1.65;
      const core = Array.from({ length: 6 }, (_, i): [number, number] => {
        // Coluna de 6 lados: três faces largas (para as correntes) e três estreitas (para as pernas)
        const a = ((120 * Math.floor(i / 2) + (i % 2 ? 38 : -38)) * Math.PI) / 180;
        return [Math.cos(a) * 0.56, Math.sin(a) * 0.56];
      });
      core.forEach(([x, y], i) => {
        const [x2, y2] = core[(i + 1) % 6];
        k.bar([x, y, 0.72], [x, y, 2.05], 0.04, C.alu, "metal");
        for (const z of [0.72, 1.44, 2.05]) k.bar([x, y, z], [x2, y2, z], 0.04, C.alu, "metal");
        k.panel([[x, y, 0.72], [x2, y2, 0.72], [x2, y2, 2.05], [x, y, 2.05]], C.clear, "glass");
      });
      for (const a of [180, 60, -60]) {
        k.at(0, 0, a, () => {
          k.truss([R, 0, 0.03], [R, 0, 1.92], 0.29);
          k.truss([R - 0.145, 0, 1.775], [0.4, 0, 1.775], 0.29);
          k.box([R, 0, 0.012], [0.46, 0.46, 0.024], C.steel, "metal");
          // Suporte do microfone, onde cai a high note
          k.pipe([1.0, 0, 1.92], [1.0, 0, 2.24], 0.016, C.dark, "matte");
          k.panel([[1.55, -0.02, 1.92], [0.85, -0.02, 1.92], [0.85, -0.02, 2.3], [1.55, -0.02, 2.3]], C.clear, "glass");
        });
        // Face larga entre duas pernas, com o marcador e a corrente
        k.at(0, 0, a + 60, () => k.tag([0.47, 0, 1.32], 0, 0.22));
        const p = (deg: number): V3 => [Math.cos((deg * Math.PI) / 180) * (R - 0.15), Math.sin((deg * Math.PI) / 180) * (R - 0.15), 1.22];
        k.chain(p(a), p(a + 120), 0.72);
      }
      // Placas verdes da Crescendo na perna de frente para os pilotos
      for (const s of [-1, 1]) {
        k.box([-1.3, s * 0.175, 1.72], [0.95, 0.03, 0.5], C.black);
        k.art("crescendoSign", [-1.3, s * 0.195, 1.72], 0.95, 0.48, s * 90);
      }
      k.box([-R, 0, 0.16], [0.31, 0.31, 0.32], own);
    });
  },
};

const crescendo: Field = {
  L: 16.541, W: 8.211, sym: "mirror",
  rails: { far: 8.27, near: 6.37 }, wall: [1.086, 8.211],
  tape: (k, { own, other }) => {
    line(k, [5.87, 0.02], [5.87, 8.19], own);
    line(k, [1.93, 0.02], [1.93, 7.75], C.black);
    path(k, [[0.02, 7.76], [3.3, 7.76], [3.3, 8.19]], own);
    path(k, [[0.02, 1.62], [2.5, 0.2]], other);
    // Zona do stage: triângulo de cantos cortados em volta das pernas
    const pts = [180, 300, 60].flatMap((a) =>
      [a - 8, a + 8].map((d): [number, number] => [
        STAGE.x + Math.cos((d * Math.PI) / 180) * 1.86,
        STAGE.y + Math.sin((d * Math.PI) / 180) * 1.86,
      ]),
    );
    path(k, [...pts, pts[0]], own);
  },
  parts: [speaker, amp, source, stage],
};

// ───────────── 2025 · REEFSCAPE ─────────────
export const REEF_AT = { x: 4.489, y: 4.026 };
/** Onde ficam as pontas dos galhos, medido do centro do recife: distância da face e altura. */
export const BRANCH = { L1: [0.7, 0.5], L2: [0.789, 0.81], L3: [0.789, 1.21], L4: [0.801, 1.83], side: 0.1645 } as const;

const reefBase: Part = {
  height: 0.75,
  delay: 0,
  draw: (k, { own }) => {
    const { x, y } = REEF_AT;
    k.prism(hexagon(x, y, 0.832), 0, 0.44, C.black);
    const outer = hexagon(x, y, 0.832);
    const inner = hexagon(x, y, 0.56);
    outer.forEach((p, i) => {
      const j = (i + 1) % 6;
      k.panel([[...p, 0.46], [...outer[j], 0.46], [...inner[j], 0.405], [...inner[i], 0.405]], C.steel, "metal");
      k.bar([...p, 0.45], [...outer[j], 0.45], 0.03, C.steel, "metal");
    });
    k.prism(inner, 0.4, 0.56, C.dark);
    k.prism(hexagon(x, y, 0.45), 0.56, 0.62, own, "matte", hexagon(x, y, 0.3));
    for (let i = 0; i < 6; i++) k.at(x, y, i * 60, () => k.tag([0.842, 0, 0.308], 0, 0.26));
  },
};

/** Os canos do recife, que crescem do chão. */
const reefPipes: Part = {
  height: 1.95,
  delay: 0.16,
  draw: (k) => {
    for (let i = 0; i < 6; i++) {
      k.at(REEF_AT.x, REEF_AT.y, i * 60, () => {
        for (const s of [-1, 1]) {
          const y = s * BRANCH.side;
          const px = 0.52;
          k.bent([[px, y, 0.4], [px, y, 1.33], [0.801, y, 1.6], [0.801, y, 1.83]], 0.021, REEF);
          for (const [tip, z] of [BRANCH.L2, BRANCH.L3]) k.pipe([px, y, z - (tip - px) * 0.7], [tip, y, z], 0.021, REEF);
        }
      });
    }
  },
};

const coralStation: Part = {
  height: 2.15,
  delay: 0.24,
  draw: (k, { own }) => {
    for (const [y, yaw] of [[0.639, 54], [7.413, -54]]) {
      corner(k, 0.879, y, yaw, 2.1, (h) => {
        k.panel([[0, -h, 0.95], [0, h, 0.95], [-0.35, h, 1.45], [-0.35, -h, 1.45]], C.steel, "metal");
        k.box([-0.02, 0, 0.95], [0.02, h * 2, 0.05], own);
        k.tag([0.03, 0, 1.49], 0, 0.24);
      });
    }
  },
};

const processor: Part = {
  height: 1.7,
  delay: 0.3,
  draw: (k, { own }) => {
    k.at(5.988, 0, 90, () => {
      const half = 0.56;
      k.box([0.02, 0, 0.09], [0.03, half * 2, 0.18], C.dark);
      k.box([0.02, 0, 0.8], [0.03, half * 2, 0.22], C.dark);
      for (const s of [-1, 1]) k.box([0.02, s * (0.355 + half) / 2, 0.45], [0.03, half - 0.355, 0.54], C.dark);
      k.box([-0.45, 0, 0.3], [0.8, 0.95, 0.03], C.sheet, "metal");
      for (const s of [-0.75, 0.75]) k.bar([-0.1, s, 0], [-0.1, s, 1.55], 0.04, C.alu, "metal");
      for (const z of [0.95, 1.55]) k.bar([-0.1, -0.75, z], [-0.1, 0.75, z], 0.035, C.alu, "metal");
      k.mesh([0, -0.7], [0, 0.7], 0.95, 1.55, 0.1);
      k.tag([-0.05, 0, 1.3], 0, 0.22);
      k.box([0.038, 0, 0.93], [0.01, half * 2, 0.03], own);
    });
  },
};

const barge: Part = {
  height: 2.75,
  delay: 0.08,
  draw: (k) => {
    const x = 17.548 / 2;
    const m = 8.052 / 2;
    // Pernas do lado de fora da mureta e no centro
    for (const y of [m - 4.3, m, m + 4.3]) {
      k.truss([x, y, 0.03], [x, y, 1.6], 0.3);
      k.box([x, y, 0.012], [0.55, 0.55, 0.024], C.steel, "metal");
    }
    for (const s of [-1, 1]) {
      k.bar([x - 0.45, m + s * 4.55, 0.03], [x - 0.15, m + s * 4.3, 1.1], 0.05, C.alu, "metal");
      k.bar([x + 0.45, m + s * 4.55, 0.03], [x + 0.15, m + s * 4.3, 1.1], 0.05, C.alu, "metal");
    }
    k.box([x, m, 1.68], [0.3, 8.75, 0.2], C.sheet, "metal");
    // A rede em calha, com as costelas na cor de cada aliança
    const arc = Array.from({ length: 13 }, (_, i): [number, number] => {
      const a = Math.PI + (Math.PI * i) / 12;
      return [Math.cos(a) * 0.56, 2.5 + Math.sin(a) * 0.62];
    });
    for (const s of [-1, 1]) {
      const [y0, y1] = [m + s * 0.3, m + s * 4.32];
      arc.slice(1).forEach(([px, pz], i) => {
        const [qx, qz] = arc[i];
        const low = i > 3 && i < 8;
        k.panel([[x + qx, y0, qz], [x + qx, y1, qz], [x + px, y1, pz], [x + px, y0, pz]], low ? 0x4a4d54 : 0x5d6168);
      });
      for (const e of [-0.56, 0.56]) k.bar([x + e, y0, 2.5], [x + e, y1, 2.5], 0.035, C.sheet, "metal");
      for (const d of [1.05, 2.14, 3.24]) {
        const y = m + s * d;
        const color = s > 0 ? BLUE : RED;
        arc.slice(1).forEach(([px, pz], i) => k.bar([x + arc[i][0] * 1.03, y + 0.35, arc[i][1] - 0.015], [x + px * 1.03, y + 0.35, pz - 0.015], 0.035, color, "matte", 0.1));
      }
      // Bicos azul-claros com o nome do jogo
      const y = m + s * 4.36;
      k.panel([...arc.map(([px, pz]): V3 => [x + px, y, pz])], 0x9fdcec);
      k.art("reef", [x, y + s * 0.02, 2.28], 0.92, 0.23, s * 90);
    }
    k.box([x, m, 2.22], [1.16, 0.5, 0.56], 0x9fdcec);
    for (const s of [-1, 1]) k.art("reef", [x + s * 0.59, m, 2.22], 0.48, 0.12, s > 0 ? 0 : 180);
    for (const s of [-1, 1]) for (const d of [1.05, 2.14, 3.24]) {
      const y = m + s * d;
      const color = s > 0 ? BLUE : RED;
      const bottom = d === 2.14 ? 0.77 : 0.08;
      k.pipe([x, y, 1.6], [x, y, bottom + 0.61], 0.012, C.sheet, "metal", 6);
      for (const z of [bottom, bottom + 0.6]) k.box([x, y, z], [0.19, 0.19, 0.02], color);
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.pipe([x + a * 0.08, y + b * 0.08, bottom], [x + a * 0.08, y + b * 0.08, bottom + 0.6], 0.017, color);
    }
  },
};

const reefscape: Field = {
  L: 17.548, W: 8.052, sym: "turn",
  rails: { far: 7.016, near: 7.016 }, wall: [1.278, 6.774],
  tape: (k, { own }) => {
    const h = hexagon(REEF_AT.x, REEF_AT.y, 1.16);
    path(k, [...h, h[0]], own);
    line(k, [7.56, 0.02], [7.56, 8.03], C.black);
    const x = 17.548 / 2;
    path(k, [[x - 0.58, 4.2], [x + 0.58, 4.2], [x + 0.58, 7.9], [x - 0.58, 7.9], [x - 0.58, 4.2]], own);
  },
  parts: [reefBase, reefPipes, coralStation, processor],
  middle: [barge],
};
export const CORAL_MARKS = [2.197, 4.026, 5.855].map((y) => [1.22, y] as const);

// ───────────── 2026 · REBUILT ─────────────
export const HUB = { x: 4.626, y: 4.035, z: 1.83 };

const hub: Part = {
  height: 3.2,
  delay: 0.05,
  draw: (k, { own }) => {
    k.at(HUB.x, HUB.y, 0, () => {
      const h = 0.597;
      // Lado dos pilotos e laterais fechados; lado do meio da quadra aberto, por onde o fuel sai
      k.box([-h + 0.02, 0, 0.64], [0.04, h * 2, 1.24], C.black);
      for (const s of [-1, 1]) {
        k.box([-0.1, s * (h - 0.02), 0.64], [0.96, 0.04, 1.24], C.black);
        k.art("rebuilt", [-0.1, s * (h + 0.006), 0.56], 0.78, 0.66, s * 90);
        k.tag([-0.36, s * (h + 0.008), 1.1], s * 90, 0.24);
        k.tag([0.0, s * (h + 0.008), 1.1], s * 90, 0.24);
        k.bar([h - 0.03, s * (h - 0.03), 0], [h - 0.03, s * (h - 0.03), 1.26], 0.05, C.alu, "metal");
      }
      k.art("rebuilt", [-h - 0.006, 0, 0.56], 0.95, 0.72, 180);
      k.tag([-h - 0.008, 0, 1.1], 180, 0.24);
      k.tag([-h - 0.008, 0.355, 1.1], 180, 0.24);
      for (const y of [-0.38, 0, 0.38]) k.bar([h - 0.03, y, 0.05], [h - 0.03, y, 0.62], 0.035, C.sheet, "metal");
      for (const z of [0.04, 0.62, 0.95, 1.25]) k.bar([h - 0.03, -h, z], [h - 0.03, h, z], 0.045, C.sheet, "metal");
      k.panel([[h - 0.05, -h, 0.08], [h - 0.05, h, 0.08], [-0.2, h, 0.62], [-0.2, -h, 0.62]], C.sheet);
      k.box([h - 0.02, -0.18, 1.1], [0.02, 0.3, 0.26], C.black);
      k.tag([h + 0.0, 0, 1.1], 0, 0.24);
      k.tag([h + 0.0, -0.355, 1.1], 0, 0.24);
      // Saia clara, funil na cor da aliança e a boca hexagonal
      const sq: [number, number][] = [[-h, -h], [h, -h], [h, h], [-h, h]];
      k.prism(sq, 1.26, 1.44, 0xbfe9e0, "matte", sq.map(([x, y]) => [x * 0.86, y * 0.86]));
      const hex = (apothem: number): [number, number][] =>
        Array.from({ length: 6 }, (_, i) => {
          const a = (i * Math.PI) / 3;
          const r = apothem / Math.cos(Math.PI / 6);
          return [r * Math.cos(a), r * Math.sin(a)];
        });
      const [low, top] = [hex(0.33), hex(0.53)];
      low.forEach((p, i) => {
        const j = (i + 1) % 6;
        k.panel([[...p, 1.4], [...low[j], 1.4], [...top[j], 1.83], [...top[i], 1.83]], 0xd9efee, "glass");
        k.panel([[...p, 1.41], [...low[j], 1.41], [low[j][0] * 1.22, low[j][1] * 1.22, 1.56], [p[0] * 1.22, p[1] * 1.22, 1.56]], own);
        k.bar([...top[i], 1.83], [...top[j], 1.83], 0.022, C.white);
        k.bar([...p, 1.4], [...top[i], 1.83], 0.016, C.white);
      });
      // Rede alta atrás da boca
      const net: V3[] = [[h + 0.12, -0.72, 1.3], [h + 0.12, 0.72, 1.3], [h + 0.3, 0.76, 3.05], [h + 0.3, -0.76, 3.05]];
      net.forEach((p, i) => i !== 0 && k.bar(net[i - 1], p, 0.035, C.dark));
      k.bar(net[3], net[0], 0.035, C.dark);
      for (const s of [-1, 1]) {
        k.bar([h - 0.03, s * (h - 0.03), 1.2], [h + 0.12, s * 0.72, 1.3], 0.035, C.dark);
        k.bar([-0.1, s * 0.74, 1.5], [h + 0.29, s * 0.76, 3.0], 0.022, C.dark);
        k.bar([-0.1, s * (h - 0.03), 1.2], [-0.1, s * 0.74, 1.5], 0.03, C.dark);
      }
      const n = 14;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const y = -0.74 + 1.48 * t;
        k.pipe([h + 0.12, y, 1.3], [h + 0.3, y, 3.05], 0.0045, C.dark, "matte", 4);
        const z = 1.3 + 1.75 * t;
        k.pipe([h + 0.12 + 0.18 * t, -0.74, z], [h + 0.12 + 0.18 * t, 0.74, z], 0.0045, C.dark, "matte", 4);
      }
    });
  },
};

const bumps: Part = {
  height: 1.1,
  delay: 0.14,
  draw: (k, { own }) => {
    const x = HUB.x;
    const d = 0.564;
    for (const [y0, y1] of [[1.586, 3.438], [4.632, 6.484]]) {
      k.panel([[x - d, y0, 0.005], [x - d, y1, 0.005], [x, y1, 0.165], [x, y0, 0.165]], own);
      k.panel([[x + d, y0, 0.005], [x + d, y1, 0.005], [x, y1, 0.165], [x, y0, 0.165]], own);
      for (const y of [y0, y1]) k.panel([[x - d, y, 0], [x + d, y, 0], [x, y, 0.165]], own);
    }
    // Trincheiras: um bloco colado no bump e um braço até a mureta
    for (const s of [-1, 1]) {
      const wallY = s < 0 ? 0 : 8.069;
      const inner = s < 0 ? 1.586 : 6.484;
      const outer = inner + s * 0.3;
      const side: [number, number][] = [[x - 0.597, 0], [x + 0.597, 0], [x + 0.597, 0.16], [x + 0.2, 0.565], [x - 0.2, 0.565], [x - 0.597, 0.16]];
      for (const y of [inner, outer]) k.panel(side.map(([px, z]): V3 => [px, y, z]), own);
      side.forEach(([px, z], i) => {
        const [qx, qz] = side[(i + 1) % side.length];
        k.panel([[px, inner, z], [px, outer, z], [qx, outer, qz], [qx, inner, qz]], own);
      });
      k.bar([x, inner, 0.615], [x, wallY, 0.615], 0.1, own);
      const ty = s < 0 ? 0.644 : 7.425;
      k.box([x, ty, 0.88], [0.05, 0.3, 0.3], C.sheet, "metal");
      k.tag([x + 0.03, ty, 0.89], 0, 0.24);
      k.tag([x - 0.03, ty, 0.89], 180, 0.24);
      k.box([x, outer - s * 0.12, 0.72], [0.22, 0.2, 0.14], C.steel, "metal");
    }
  },
};

const tower: Part = {
  height: 2.1,
  delay: 0.22,
  draw: (k, { own }) => {
    k.at(0, 3.75, 0, () => {
      k.box([0.02, 0, 0.99], [0.05, 1.25, 1.98], C.black);
      k.art("rebuilt", [0.05, 0, 1.44], 1.08, 0.9, 0);
      k.tag([0.05, 0, 0.55], 0, 0.24);
      k.tag([0.05, 0.43, 0.55], 0, 0.24);
      k.box([0.574, 0, 0.004], [1.148, 0.99, 0.008], C.dark);
      for (const s of [-1, 1]) {
        k.box([1.05, s * 0.43, 0.915], [0.089, 0.038, 1.831], own);
        k.bar([0.05, s * 0.2, 1.1], [1.03, s * 0.42, 0.98], 0.045, C.sheet, "metal");
        k.bar([0.05, s * 0.5, 0.74], [1.03, s * 0.43, 0.74], 0.04, C.sheet, "metal");
      }
      for (const z of [0.686, 1.143, 1.6]) k.pipe([1.05, -0.6, z], [1.05, 0.6, z], 0.021, own);
    });
    // Outpost: a rampa de fuel no canto
    for (const y of [0.04, 1.26]) k.bar([0.02, y, 0], [0.02, y, 1.98], 0.045, C.alu, "metal");
    for (const z of [0.25, 0.7, 0.9, 1.98]) k.bar([0.02, 0.04, z], [0.02, 1.26, z], 0.04, C.alu, "metal");
    k.box([0.02, 0.65, 1.45], [0.012, 1.2, 1.05], C.clear, "glass");
    k.box([0.02, 0.65, 0.48], [0.012, 1.2, 0.42], C.clear, "glass");
    k.panel([[0.16, 0.12, 0.72], [0.16, 1.18, 0.72], [-0.75, 1.18, 0.96], [-0.75, 0.12, 0.96]], C.dark);
    for (const y of [0.12, 1.18]) k.panel([[0.18, y, 0.7], [0.18, y, 0.84], [-0.75, y, 1.2], [-0.75, y, 0.94]], C.black);
    k.tag([0.045, 0.666, 0.55], 0, 0.2);
    k.tag([0.045, 1.098, 0.55], 0, 0.2);
    // Depot: a bandeja no chão
    k.box([0.66, 5.965, 0.014], [0.076, 1.07, 0.028], own);
    for (const y of [5.43, 6.5]) k.box([0.343, y, 0.014], [0.686, 0.076, 0.028], own);
  },
};

const rebuilt: Field = {
  L: 16.541, W: 8.069, sym: "turn",
  rails: { far: 8.27, near: 8.27 }, wall: [1.3, 8.069],
  tape: (k, { own }) => line(k, [4.029, 0.02], [4.029, 8.05], own),
  parts: [hub, bumps, tower],
};
export const FUEL = {
  /** Retângulo de 384 bolas no meio, em duas metades. */
  pile: Array.from({ length: 384 }, (_, i): V3 => {
    const col = i % 12;
    const row = Math.floor(i / 12);
    return [8.2705 + (col - 5.5) * 0.152, 4.0345 + (row - 15.5) * 0.152 + (row < 16 ? -0.09 : 0.09), 0.075];
  }),
  /** 24 no depot e 24 na rampa do outpost, em cada lado. */
  side: [
    ...Array.from({ length: 24 }, (_, i): V3 => [0.1 + (i % 4) * 0.153, 5.965 + (Math.floor(i / 4) - 2.5) * 0.16, 0.075]),
    ...Array.from({ length: 24 }, (_, i): V3 => {
      const x = 0.05 - Math.floor(i / 6) * 0.17;
      return [x, 0.65 + ((i % 6) - 2.5) * 0.165, 0.75 + (0.16 - x) * 0.264 + 0.075];
    }),
  ],
};

/** O próximo jogo ainda é segredo: só o carpete, a linha do meio e as paredes. */
const biocore: Field = {
  L: 16.541, W: 8.069, sym: "mirror",
  rails: { far: 8.27, near: 8.27 }, wall: [0, 8.069],
  tape: () => {},
  parts: [],
};

export const FIELDS: Field[] = [chargedUp, crescendo, reefscape, rebuilt, biocore];
