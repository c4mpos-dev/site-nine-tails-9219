"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Match } from "@/content/matches";
import { VideoDialog, type MatchVideo } from "@/components/seasons/VideoDialog";
import type { MatchScene } from "@/components/seasons/field/match";

export type ReplayEvent = { key: string; name: string; field: number; game: string; robot: string; robotName: string; matches: Match[] };
type Info = Record<number, { name: string; city: string }>;

const US = 9219;
const word = { W: "Vitória", L: "Derrota", T: "Empate" } as const;
export const replayId = (event: string, label: string) => `${event}-${label.toLowerCase()}`;
const phase = (label: string) =>
  ({ Q: "Qualificação", P: "Playoffs, partida", F: "Final, partida" })[label[0]] ? `${{ Q: "Qualificação", P: "Playoffs, partida", F: "Final, partida" }[label[0]]} ${label.slice(1)}` : label;

const onHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const QUERY = "(prefers-reduced-motion: reduce)";
const onMotion = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** Escolha uma partida e ela aparece na quadra do ano, com as seis equipes e o placar. */
export function Replay({ events, info }: { events: ReplayEvent[]; info: Info }) {
  const all = events.flatMap((e) => e.matches.map((m) => ({ e, m, id: replayId(e.key, m[1]) })));
  const hash = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => "");
  const i = Math.max(0, all.findIndex((x) => x.id === hash));
  const { e, m, id } = all[i];
  const [, label, side, allies, opponents, ours, theirs, result, vid] = m;

  const host = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const scores = useRef<HTMLDivElement>(null);
  const scene = useRef<MatchScene>(undefined);
  const [state, setState] = useState<"wait" | "on" | "off">("wait");
  const [video, setVideo] = useState<MatchVideo | null>(null);
  const still = useSyncExternalStore(onMotion, () => window.matchMedia(QUERY).matches, () => false);

  // A nossa equipe fica no meio da aliança: a posição real no box dos pilotos não está nos dados
  const mine = [allies[0], US, ...allies.slice(1)].filter((n) => n !== undefined);
  const [red, blue] = side === "R" ? [mine, opponents] : [opponents, mine];
  const [redScore, blueScore] = side === "R" ? [ours, theirs] : [theirs, ours];

  useEffect(() => {
    const box = host.current;
    if (!box) return;
    let gone = false;
    import("@/components/seasons/field/match")
      .then(({ createMatch }) =>
        createMatch(box, {
          tags: [...(tags.current?.children ?? [])] as HTMLElement[],
          scores: [...(scores.current?.children ?? [])] as HTMLElement[],
          still,
          onLost: () => setState("off"),
        }),
      )
      .then((made) => {
        if (gone) return made.dispose();
        scene.current = made;
        setState("on");
      })
      .catch(() => !gone && setState("off"));
    return () => {
      gone = true;
      scene.current?.dispose();
      scene.current = undefined;
    };
  }, [still]);

  const key = [id, state].join();
  useEffect(() => {
    scene.current?.show({ id, field: e.field, robot: e.robot, red, blue, redScore, blueScore, won: result === "W" });
    // Só muda quando a partida muda ou a cena fica pronta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const go = (next: string) => {
    window.history.replaceState(null, "", `#${next}`);
    // replaceState não avisa ninguém: o endereço é quem diz qual partida está na tela
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  const drag = useRef<number | null>(null);

  const list = (teams: number[], color: "red" | "blue") => (
    <div className={cn("border-t-4 pt-4", color === "red" ? "border-[#cb1720]" : "border-[#1b45c9]")}>
      <h2 className="flex items-baseline justify-between gap-4">
        <span className="heading text-2xl">Aliança {color === "red" ? "vermelha" : "azul"}</span>
        <span className="heading text-4xl tabular-nums">{color === "red" ? redScore : blueScore}</span>
      </h2>
      <ul className="mt-3 divide-y divide-line">
        {teams.map((n) => (
          <li key={n} className="flex items-baseline gap-4 py-2.5">
            <span className={cn("w-14 shrink-0 font-bold tabular-nums", n === US && "text-accent")}>{n}</span>
            <span className="min-w-0">
              <span className="block font-bold">{n === US ? `Nine Tails, com o ${e.robotName}` : (info[n]?.name ?? "Equipe sem cadastro")}</span>
              {n === US ? <span className="text-sm text-muted">Resende, RJ</span> : info[n]?.city && <span className="text-sm text-muted">{info[n].city}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <>
      <section className="-mt-px bg-brand text-brand-ink" aria-label="Partida na quadra">
        <div
          className={cn("relative h-[60svh] min-h-80 touch-pan-y select-none overflow-hidden", state === "off" && "hidden", state === "on" && "cursor-grab active:cursor-grabbing")}
          onPointerDown={(ev) => {
            drag.current = ev.clientX;
            ev.currentTarget.setPointerCapture(ev.pointerId);
          }}
          onPointerMove={(ev) => {
            if (drag.current === null) return;
            scene.current?.turn(ev.clientX - drag.current);
            drag.current = ev.clientX;
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <div
            ref={host}
            role="img"
            aria-label={`Quadra de ${e.game} em 3D com as duas alianças e o placar: ${ours} a ${theirs}`}
            className={cn("absolute inset-0 transition-opacity duration-700 [&>canvas]:size-full", state === "on" ? "opacity-100" : "opacity-0")}
          />
          <div ref={tags} aria-hidden className="pointer-events-none absolute inset-0">
            {/* Mesma ordem da cena: azul e depois vermelha */}
            {[...blue, ...red].map((n, k) => (
              <div key={k} className="absolute left-0 top-0 opacity-0 transition-opacity duration-300">
                <span
                  className={cn(
                    "absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-bold tabular-nums sm:px-2 sm:text-sm",
                    n === US ? "bg-brand-strong text-white" : "bg-white text-brand-strong",
                  )}
                >
                  {n}
                  {n === US && <span className="hidden sm:inline"> {e.robotName}</span>}
                </span>
              </div>
            ))}
          </div>
          <div ref={scores} aria-hidden className="pointer-events-none absolute inset-0">
            {[0, 1].map((k) => (
              <div key={k} className="heading absolute left-0 top-0 text-3xl tabular-nums opacity-0 transition-opacity [text-shadow:0_2px_10px_rgb(74_0_97/0.7)] sm:text-6xl">
                <span className="absolute -translate-x-1/2 -translate-y-full" />
              </div>
            ))}
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 pb-8 pt-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
            <div aria-live="polite">
              <p className="font-bold text-band-accent">
                {e.name}, {phase(label).toLowerCase()}
              </p>
              <p className="heading text-3xl sm:text-4xl">
                {word[result]} por <span className="tabular-nums">{ours} a {theirs}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {vid && (
                <button
                  type="button"
                  onClick={() => setVideo({ id: vid, title: `${e.name}, ${label}: ${ours} x ${theirs}` })}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md bg-white px-4 font-bold text-brand transition-colors hover:bg-band-accent focus-visible:outline-white"
                >
                  <Play className="size-4 fill-current" /> Assistir ao vídeo
                </button>
              )}
              {[
                { to: i - 1, name: "Partida anterior", Icon: ChevronLeft },
                { to: i + 1, name: "Próxima partida", Icon: ChevronRight },
              ].map(({ to, name, Icon }) => (
                <button
                  key={name}
                  type="button"
                  aria-label={name}
                  title={name}
                  disabled={!all[to]}
                  onClick={() => go(all[to].id)}
                  className="grid size-11 cursor-pointer place-items-center rounded-md bg-white/15 transition-colors hover:bg-white/25 focus-visible:outline-white disabled:cursor-default disabled:opacity-40"
                >
                  <Icon className="size-5" />
                </button>
              ))}
            </div>
          </div>

          <div className="-mx-4 mt-6 flex gap-x-0.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Competição">
            {events.map((x) => (
              <button
                key={x.key}
                type="button"
                aria-pressed={x === e}
                onClick={() => x !== e && go(replayId(x.key, x.matches[0][1]))}
                className={cn(
                  "min-h-11 shrink-0 cursor-pointer whitespace-nowrap border-b-2 px-1.5 text-sm font-bold transition-colors focus-visible:outline-white",
                  x === e ? "border-white text-white" : "border-transparent text-white/70 hover:text-white",
                )}
              >
                {x.name}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={`Partidas em ${e.name}`}>
            {e.matches.map((x) => {
              const own = replayId(e.key, x[1]);
              return (
                <button
                  key={own}
                  type="button"
                  aria-pressed={own === id}
                  aria-label={`${phase(x[1])}: ${word[x[7]].toLowerCase()} por ${x[5]} a ${x[6]}`}
                  title={`${word[x[7]]}, ${x[5]} x ${x[6]}`}
                  onClick={() => go(own)}
                  className={cn(
                    "min-h-11 min-w-12 cursor-pointer rounded-md border-2 px-2 text-sm font-bold tabular-nums transition-colors focus-visible:outline-white",
                    own === id ? "border-white bg-white text-brand" : x[7] === "W" ? "border-transparent bg-white/25 hover:bg-white/35" : "border-white/35 hover:border-white",
                    x[7] === "T" && "border-dashed",
                  )}
                >
                  {x[1]}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-sm text-white/80">Fundo claro é vitória, só contorno é derrota, tracejado é empate. Q é qualificação, P é playoff e F é final.</p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2">
          {list(blue, "blue")}
          {list(red, "red")}
        </div>
        <p className="mt-10 max-w-2xl text-muted">
          Equipes, alianças, cores e placar são os oficiais, do The Blue Alliance. A posição dos robôs é ilustrativa, porque ninguém registra por onde cada um andou, e
          os robôs das outras equipes são modelos genéricos.
        </p>
        <p className="mt-6">
          <Link href={`/competitions/${e.key}`} className="text-link">
            Ver a competição inteira
          </Link>
        </p>
      </div>
      <VideoDialog video={video} onClose={() => setVideo(null)} />
    </>
  );
}
