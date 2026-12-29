"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useInView } from "motion/react";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Node, Region } from "@/lib/network";

const C = 500;
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const point = (a: number, d: number) => [C + d * Math.cos(a), C + d * Math.sin(a)];
const n2 = (x: number) => x.toFixed(1);

/** Fatia de um círculo, começando no topo. */
function slice(r: number, share: number) {
  const a = -Math.PI / 2 + share * 2 * Math.PI;
  return `M0 0V${-r}A${r} ${r} 0 ${share > 0.5 ? 1 : 0} 1 ${n2(r * Math.cos(a))} ${n2(r * Math.sin(a))}Z`;
}
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Todas as equipes que já dividiram a quadra com a gente. A distância até a raposa diz quantas
 * partidas foram; a fatia roxa, quantas delas na mesma aliança; o lado, de que região a equipe é.
 */
export function AllianceMap({ nodes, regions, rings }: { nodes: Node[]; regions: Region[]; rings: { n: number; d: number }[] }) {
  const svg = useRef<SVGSVGElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const open = useInView(svg, { once: true, amount: 0.25 });
  const [picked, setPicked] = useState(nodes[0].n);
  const [hover, setHover] = useState<number | null>(null);
  const [text, setText] = useState("");
  const on = nodes.find((x) => x.n === picked)!;
  const over = nodes.find((x) => x.n === hover);

  const found = useMemo(() => {
    const q = plain(text.trim());
    return q ? nodes.filter((x) => String(x.n).startsWith(q) || plain(`${x.name} ${x.city}`).includes(q)).slice(0, 6) : [];
  }, [text, nodes]);

  // O dedo é maior que a bolinha: vale a equipe mais perto do toque
  const nearest = (e: React.PointerEvent | React.MouseEvent) => {
    const box = svg.current!.getBoundingClientRect();
    const [x, y] = [((e.clientX - box.left) / box.width) * 1000, ((e.clientY - box.top) / box.height) * 1000];
    let best: Node | null = null;
    let dist = 46;
    for (const node of nodes) {
      const d = Math.hypot(node.x - x, node.y - y) - node.r;
      if (d < dist) [best, dist] = [node, d];
    }
    return best;
  };
  const pick = (n: number, scroll = false) => {
    setPicked(n);
    setText("");
    if (scroll) top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <div ref={top} className="grid scroll-mt-24 gap-10 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
        <div>
          <svg
            ref={svg}
            viewBox="0 0 1000 1000"
            role="img"
            aria-label={`Desenho com as ${nodes.length} equipes em volta da raposa. A lista completa está logo abaixo.`}
            className="w-full cursor-pointer touch-manipulation select-none overflow-visible"
            onPointerMove={(e) => e.pointerType === "mouse" && setHover(nearest(e)?.n ?? null)}
            onPointerLeave={() => setHover(null)}
            onClick={(e) => {
              const hit = nearest(e);
              if (hit) pick(hit.n);
            }}
          >
            {regions.map((g) => {
              const mid = (g.from + g.to) / 2;
              const flip = Math.sin(mid) > 0;
              const [a, b] = flip ? [g.to, g.from] : [g.from, g.to];
              const d = flip ? 497 : 484;
              const [x0, y0] = point(a, d);
              const [x1, y1] = point(b, d);
              const wide = (g.to - g.from) * d > g.name.length * 13;
              const [i0, j0] = point(g.from, 110);
              const [i1, j1] = point(g.from, 476);
              const [k0, l0] = point(g.to, 476);
              const [k1, l1] = point(g.to, 110);
              const large = g.to - g.from > Math.PI ? 1 : 0;
              const live = (over ?? on).region === g.name;
              return (
                <g key={g.name}>
                  <path
                    d={`M${n2(i0)} ${n2(j0)}L${n2(i1)} ${n2(j1)}A476 476 0 ${large} 1 ${n2(k0)} ${n2(l0)}L${n2(k1)} ${n2(l1)}A110 110 0 ${large} 0 ${n2(i0)} ${n2(j0)}Z`}
                    className={cn("transition-colors duration-300", live ? "fill-brand/14" : "fill-brand/6")}
                  />
                  <path id={`arc-${g.count}-${g.name.length}`} d={`M${n2(x0)} ${n2(y0)}A${d} ${d} 0 ${large} ${flip ? 0 : 1} ${n2(x1)} ${n2(y1)}`} fill="none" />
                  {wide && (
                    <text className="heading fill-fg text-[21px]">
                      <textPath href={`#arc-${g.count}-${g.name.length}`} startOffset="50%" textAnchor="middle">
                        {g.name}
                      </textPath>
                    </text>
                  )}
                </g>
              );
            })}
            {rings.map((r) => (
              <circle key={r.n} cx={C} cy={C} r={r.d} fill="none" className="stroke-brand/25" strokeDasharray="2 7" strokeWidth="1.5" />
            ))}

            {[over, on].map(
              (x, i) =>
                x && (
                  <line key={i} x1={C} y1={C} x2={x.x} y2={x.y} className="stroke-brand-strong" strokeWidth={2 + x.matches.length * 0.35} strokeLinecap="round" opacity={open ? (i ? 1 : 0.35) : 0} />
                ),
            )}
            {nodes.map((x, i) => {
              const total = x.with + x.against;
              const active = x === on || x === over;
              return (
                <g
                  key={x.n}
                  style={{
                    transform: open ? `translate(${x.x}px, ${x.y}px)` : `translate(${C}px, ${C}px) scale(0.2)`,
                    transitionDelay: open ? `${Math.min(i * 6, 700)}ms` : undefined,
                  }}
                  className="transition-transform duration-1000 ease-out motion-reduce:transition-none"
                >
                  <circle r={x.r + (active ? 5 : 2.5)} className={active ? "fill-brand-strong" : "fill-bg"} />
                  <circle r={x.r} fill="#d9c3e0" />
                  {x.against === 0 ? <circle r={x.r} className="fill-brand" /> : x.with > 0 && <path d={slice(x.r, x.with / total)} className="fill-brand" />}
                </g>
              );
            })}
            <g className={cn("transition-opacity delay-700 duration-500 motion-reduce:transition-none", open ? "opacity-100" : "opacity-0")}>
              {nodes
                .filter((x) => x.label !== undefined || x === on || x === over)
                .map((x) => (
                  <text
                    key={x.n}
                    x={x.x}
                    y={x.y + (x.label ?? -x.r - 8)}
                    textAnchor="middle"
                    className={cn("stroke-bg text-[19px] font-bold tabular-nums [paint-order:stroke]", x === on || x === over ? "fill-brand-strong" : "fill-fg")}
                    strokeWidth="5"
                    strokeLinejoin="round"
                  >
                    {x.n}
                  </text>
                ))}
            </g>
            <circle cx={C} cy={C} r="78" className="fill-bg stroke-brand" strokeWidth="4" />
            <image href="/brand/emblem.webp" x={C - 58} y={C - 54} width="116" height="108" />
          </svg>
          <p className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
            <span className="flex items-center gap-2">
              <span className="size-3.5 rounded-full bg-brand" /> Jogou com a gente
            </span>
            <span className="flex items-center gap-2">
              <span className="size-3.5 rounded-full bg-[#d9c3e0]" /> Jogou contra
            </span>
            <span>Mais perto da raposa, mais partidas em comum.</span>
          </p>
        </div>

        <div className="lg:sticky lg:top-24">
          <div className="relative">
            <label htmlFor="equipe" className="font-bold">
              Procure uma equipe
            </label>
            <div className="mt-2 flex items-center gap-2 rounded-md border border-line bg-surface-2 px-3 focus-within:border-brand">
              <Search aria-hidden className="size-4 shrink-0 text-muted" />
              <input
                id="equipe"
                type="search"
                value={text}
                autoComplete="off"
                placeholder="Número, nome ou cidade"
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && found[0]) pick(found[0].n);
                  if (e.key === "Escape") setText("");
                }}
                className="h-12 w-full bg-transparent outline-none placeholder:text-muted"
              />
            </div>
            {text.trim() && (
              <ul className="absolute inset-x-0 z-10 mt-1 overflow-hidden rounded-md border border-line bg-surface-2 shadow-lg">
                {found.map((x) => (
                  <li key={x.n}>
                    <button type="button" onClick={() => pick(x.n)} className="flex min-h-11 w-full cursor-pointer items-baseline gap-3 px-3 py-2 text-left hover:bg-surface focus-visible:bg-surface">
                      <span className="w-12 shrink-0 font-bold tabular-nums">{x.n}</span>
                      <span className="truncate">{x.name}</span>
                    </button>
                  </li>
                ))}
                {!found.length && <li className="px-3 py-3 text-muted">Ainda não jogamos com essa equipe. Quem sabe na Biocore?</li>}
              </ul>
            )}
          </div>

          <div aria-live="polite" className="mt-8">
            <p className="heading text-5xl text-accent tabular-nums">{on.n}</p>
            <h2 className="heading mt-1 text-3xl [overflow-wrap:anywhere]">{on.name}</h2>
            {on.city && <p className="mt-1 text-muted">{on.city}</p>}
            <p className="mt-4 text-lg">
              {on.with > 0 && (
                <>
                  <strong>{plural(on.with, "partida", "partidas")} com a gente</strong>, {on.won ? plural(on.won, "vitória", "vitórias") : "nenhuma vitória ainda"}
                  {on.against > 0 ? ". " : "."}
                </>
              )}
              {on.against > 0 && <strong>{plural(on.against, "partida", "partidas")} do outro lado.</strong>}
            </p>
            <ul className="mt-5 flex flex-wrap gap-1.5">
              {on.matches.map((m) => (
                <li key={m.id}>
                  <Link
                    href={`/replay#${m.id}`}
                    title={`${m.where}, ${m.label}: ${m.ours} x ${m.theirs}, ${m.ally ? "na mesma aliança" : "do outro lado"}`}
                    className={cn(
                      "flex min-h-11 items-center rounded-md px-2.5 text-sm font-bold transition-colors",
                      m.ally ? "bg-brand text-white hover:bg-brand-strong" : "bg-[#d9c3e0] text-brand-strong hover:bg-[#cbb0d4]",
                    )}
                  >
                    {m.where} {m.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted">Clique numa partida para vê-la na quadra em 3D.</p>
          </div>
        </div>
      </div>

      <h2 className="heading mt-20 text-4xl">Todas as equipes</h2>
      <div className="mt-6 columns-1 gap-10 sm:columns-2 lg:columns-3">
        {regions.map((g) => (
          <section key={g.name} className="mb-8">
            <h3 className="heading border-b-2 border-brand pb-1 text-2xl">{g.name}</h3>
            <ul className="mt-2">
              {nodes
                .filter((x) => x.region === g.name)
                .map((x) => (
                  <li key={x.n} className="break-inside-avoid">
                    <button type="button" onClick={() => pick(x.n, true)} className="flex min-h-9 w-full cursor-pointer items-baseline gap-3 py-1 text-left hover:text-accent">
                      <span className="w-12 shrink-0 font-bold tabular-nums">{x.n}</span>
                      <span className="min-w-0 flex-1 truncate">{x.name}</span>
                      <span className="shrink-0 text-sm tabular-nums text-muted">{x.with + x.against}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
