"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { Countdown } from "./Countdown";
import type { FieldScene } from "./field/scene";

/** Os cinco anos, na mesma ordem de FIELDS em field/fields.ts. */
const YEARS: { year: number; slug: string; game: string; field: string; play?: string }[] = [
  {
    year: 2023,
    slug: "2023-charged-up",
    game: "Charged Up",
    field: "Cones e cubos vão para uma grade de três alturas. No fim, os robôs sobem na charge station e precisam deixá-la nivelada.",
    play: "O Tank Tails, da nossa estreia, encosta na grade e põe o cone na haste mais alta. O The Answer vai buscar um cubo: quando a garra encaixa, o jogador humano vira o macarrão de piscina para o verde. Aí ele volta de ré, entrega por cima e sobe na charge station.",
  },
  {
    year: 2024,
    slug: "2024-crescendo",
    game: "Crescendo",
    field: "O tema é música. Os anéis laranja, as notes, entram no speaker ou no amp. No fim, os robôs se penduram nas correntes do stage.",
    play: "O Garuttinho lança a note no speaker e sai atrás da próxima. Com o que ele ensinou veio o Predator, que faz a mesma jogada com swerve e foi à final do Off-Season do Mato Grosso.",
  },
  {
    year: 2025,
    slug: "2025-reefscape",
    game: "Reefscape",
    field: "O fundo do mar. Os tubos brancos são corais, que se encaixam nos galhos do recife em quatro alturas. As bolas verdes são algas.",
    play: "O Arak preenche o recife do L1 ao L4. Cada altura era automática no controle, e no autônomo ele já colocava um coral no L4.",
  },
  {
    year: 2026,
    slug: "2026-rebuilt",
    game: "Rebuilt",
    field: "O tema é arqueologia. São 504 bolas amarelas, o fuel, para lançar no hub. No fim, os robôs escalam a tower.",
    play: "O Pharaoh recolhe o fuel do chão e atira no hub, que devolve as bolas para o meio da quadra. Com ele fomos aos playoffs em Osasco.",
  },
  {
    year: 2027,
    slug: "2027-biocore",
    game: "Biocore",
    field: "Ninguém sabe ainda como é a próxima quadra. O jogo aparece no kickoff, em 9 de janeiro, e a vaga ao lado do Pharaoh é do robô que vamos construir.",
  },
];
const LAST = 9;

const LABELS = [
  { year: 0, at: "0.4,1.07,1.2", text: "Grade", dx: -20, dy: -60 },
  { year: 0, at: "3.95,2.75,0.25", text: "Charge station", dx: 40, dy: 110 },
  { year: 0, at: "0.36,6.8,2", text: "Substation", dx: 40, dy: -50 },
  { year: 1, at: "0.3,5.55,2.6", text: "Speaker", dx: -10, dy: -55 },
  { year: 1, at: "1.84,8.4,1.4", text: "Amp", dx: 60, dy: -70 },
  { year: 1, at: "4.87,4.1,2.05", text: "Stage", dx: 60, dy: -110 },
  { year: 2, at: "4.49,4.03,1.8", text: "Recife", dx: -40, dy: -80 },
  { year: 2, at: "8.77,7.4,2.5", text: "Barge", dx: 60, dy: -60 },
  { year: 2, at: "5.99,0,0.95", text: "Processor", dx: -30, dy: 80 },
  { year: 3, at: "4.63,4.03,2.4", text: "Hub", dx: -10, dy: -80 },
  { year: 3, at: "1.05,3.75,1.8", text: "Tower", dx: -20, dy: -80 },
  { year: 3, at: "8.27,2.2,0.1", text: "Fuel", dx: 50, dy: 100 },
];

/** Os nomes, na ordem dos robôs em field/scene.ts. */
const ROBOTS = ["Tank Tails", "The Answer", "Garuttinho", "Predator", "Arak", "Pharaoh"];

/** 2023 e 2024 têm dois robôs jogando, então a parte da jogada pede mais rolagem: [início, fim, peso]. */
const SLOW: [number, number, number][] = [[0.88, 1.66, 3], [2.88, 3.66, 1.7]];
const RUN = LAST + SLOW.reduce((n, [a, b, w]) => n + (b - a) * (w - 1), 0);
/** Quanto de rolagem leva até o instante `u`, e o contrário. */
const toScroll = (u: number) => SLOW.reduce((n, [a, b, w]) => n + Math.max(0, Math.min(u, b) - a) * (w - 1), u);
const toField = (s: number) => {
  let u = s;
  for (const [a, b, w] of SLOW) if (u > a) u = u < a + (b - a) * w ? a + (u - a) / w : u - (b - a) * (w - 1);
  return u;
};

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * A quadra da FRC em miniatura, que troca de jogo conforme a página rola: os elementos de um ano
 * afundam no carpete e os do ano seguinte sobem, e em cada um os nossos robôs fazem a jogada deles.
 * Com "reduzir movimento", a quadra fica parada e o ano é escolhido nos botões. Sem 3D, fica a foto.
 */
export function SeasonField({ photos }: { photos: Record<string, { src: string; alt: string }> }) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const scene = useRef<FieldScene>(undefined);
  const picked = useRef(0);
  const [at, setAt] = useState({ year: 0, play: false });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const still = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
  const flat = still || failed;

  useEffect(() => {
    const el = section.current;
    const box = host.current;
    if (!el || !box || failed) return;
    let gone = false;

    const sync = (jump = false) => {
      if (still) return scene.current?.setTarget(2 * picked.current + 0.7, true);
      const r = el.getBoundingClientRect();
      const run = r.height - (stage.current?.offsetHeight ?? 0);
      // Antes de prender na tela, a primeira quadra já vai subindo
      const u = r.top > 0 ? -0.7 * Math.min(1, r.top / window.innerHeight) : toField(Math.min(1, -r.top / Math.max(1, run)) * RUN);
      scene.current?.setTarget(u, jump);
      const year = Math.min(YEARS.length - 1, Math.max(0, Math.floor((u + 0.2) / 2)));
      const play = !!YEARS[year].play && u - 2 * year > 0.86;
      setAt((old) => (old.year === year && old.play === play ? old : { year, play }));
    };
    const onScroll = () => sync();
    const load = async () => {
      const { createField } = await import("./field/scene");
      if (gone) return;
      const made = await createField(box, {
        labels: [...(tags.current?.children ?? [])] as HTMLElement[],
        still,
        onLost: () => setFailed(true),
      });
      if (gone) return made.dispose();
      scene.current = made;
      // Quem abre a página no topo vê a primeira quadra subir
      if (!still && Math.abs(el.getBoundingClientRect().top) < 10) made.setTarget(-0.7, true);
      else sync(true);
      sync();
      setReady(true);
    };
    // O three.js só é baixado quando a seção está chegando
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        load().catch(() => !gone && setFailed(true));
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(el);
    if (!still) window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      gone = true;
      near.disconnect();
      window.removeEventListener("scroll", onScroll);
      scene.current?.dispose();
      scene.current = undefined;
      setReady(false);
    };
  }, [still, failed]);

  const go = (year: number) => {
    if (flat) {
      picked.current = year;
      setAt({ year, play: false });
      scene.current?.setTarget(2 * year + 0.7, true);
      return;
    }
    const el = section.current!;
    const run = el.offsetHeight - (stage.current?.offsetHeight ?? 0);
    const u = year === YEARS.length - 1 ? LAST : 2 * year + 0.6;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + (run * toScroll(u)) / RUN, behavior: "smooth" });
  };

  const photo = photos[YEARS[at.year].slug];

  return (
    <section
      ref={section}
      aria-labelledby="quadras"
      className="relative -mt-16 bg-brand text-brand-ink"
      style={flat ? undefined : { height: `${RUN * 75 + 100}svh` }}
    >
      <div ref={stage} className={cn("overflow-hidden", flat ? "flex flex-col gap-8 pb-16 pt-28" : "sticky top-0 h-svh")}>
        <div
          ref={host}
          role="img"
          aria-label={`Miniatura 3D da quadra de ${YEARS[at.year].year}, ${YEARS[at.year].game}`}
          className={cn(
            "pointer-events-none transition-opacity duration-700 [&>canvas]:size-full",
            flat ? "relative order-2 h-[60svh]" : "absolute inset-0",
            ready || failed ? "opacity-100" : "opacity-0",
            failed && !photo && "hidden",
          )}
        >
          {failed && photo && <Image quality={90} src={photo.src} alt={photo.alt} fill sizes="100vw" className="object-cover" />}
        </div>

        {!flat && (
          <>
            {/* Mantém o texto legível quando a quadra passa por trás */}
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-[50%] bg-gradient-to-t from-brand from-70% to-transparent lg:inset-y-0 lg:right-auto lg:h-full lg:w-[41%] lg:bg-gradient-to-r lg:from-72%"
            />
            <div ref={tags} aria-hidden className="pointer-events-none absolute inset-0 hidden md:block">
              {LABELS.map((l) => (
                <div key={l.text} data-year={l.year} data-at={l.at} className="absolute left-0 top-0 opacity-0 transition-opacity duration-300">
                  <svg className="absolute overflow-visible" width="1" height="1">
                    <line x2={l.dx} y2={l.dy} stroke="#fff" strokeWidth="1.5" />
                    <circle r="4.5" fill="#fff" stroke="#4a0061" strokeWidth="1.5" />
                  </svg>
                  <span
                    className="absolute whitespace-nowrap rounded bg-white px-2 py-1 text-sm font-bold text-brand-strong"
                    style={{ left: l.dx, top: l.dy, transform: "translate(-50%, -50%)" }}
                  >
                    {l.text}
                  </span>
                </div>
              ))}
              {ROBOTS.map((name, i) => (
                <div key={name} data-robot={i} className="absolute left-0 top-0 opacity-0 transition-opacity duration-300">
                  <span className="absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded bg-brand-strong px-2 py-1 text-sm font-bold text-white">{name}</span>
                </div>
              ))}
            </div>
          </>
        )}

        <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6", flat ? "contents" : "pointer-events-none absolute inset-0")}>
          <h1
            id="quadras"
            className={cn("heading text-2xl sm:text-3xl", flat ? "order-1 mx-auto w-full max-w-6xl px-4 sm:px-6" : "absolute left-4 top-24 sm:left-6")}
          >
            Todo ano, uma quadra nova
          </h1>

          <div className={cn(flat ? "order-4 mx-auto w-full max-w-6xl px-4 sm:px-6" : "absolute inset-x-4 bottom-20 sm:inset-x-6 lg:bottom-[17%] lg:w-[21.5rem]")}>
            <ol className="grid">
              {YEARS.map((y, i) => {
                const on = i === at.year;
                return (
                  <li
                    key={y.slug}
                    aria-hidden={flat && !on}
                    className={cn(
                      "col-start-1 row-start-1 max-w-md self-end transition duration-500",
                      flat && "self-start",
                      on ? "opacity-100" : cn("invisible opacity-0", i < at.year ? "-translate-y-4" : "translate-y-4"),
                    )}
                  >
                    <h2 className="heading">
                      <span className="block text-2xl text-band-accent sm:text-3xl">{y.year}</span>
                      <span className="block text-5xl sm:text-6xl lg:text-7xl">{y.game}</span>
                    </h2>
                    <div className={cn("mt-3 text-base leading-relaxed text-white/90 sm:text-lg", !flat && "grid")}>
                      <p className={cn(!flat && "col-start-1 row-start-1 transition duration-500", !flat && on && at.play && "-translate-y-3 opacity-0")}>{y.field}</p>
                      {y.play && (
                        <p className={cn(flat ? "mt-3" : "col-start-1 row-start-1 transition duration-500", !flat && !(on && at.play) && "translate-y-3 opacity-0")}>
                          {y.play}
                        </p>
                      )}
                    </div>
                    {!y.play && <Countdown className="mt-5 text-fg" />}
                    <Link href={`/seasons/${y.slug}`} className="pointer-events-auto mt-4 inline-block font-bold underline underline-offset-4 focus-visible:outline-white">
                      Ver a temporada {y.year}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>

          <nav
            aria-label="Escolher a quadra"
            className={cn(
              "pointer-events-auto flex items-center sm:gap-x-1",
              flat ? "order-3 mx-auto w-full max-w-6xl px-4 sm:px-6" : "absolute bottom-5 left-2 right-4 sm:left-4 lg:bottom-8",
            )}
          >
            {YEARS.map((y, i) => (
              <button
                key={y.year}
                type="button"
                onClick={() => go(i)}
                aria-current={i === at.year ? "true" : undefined}
                className={cn(
                  "heading min-h-11 cursor-pointer border-b-2 px-1.5 text-lg sm:px-2 sm:text-xl transition-colors focus-visible:outline-white",
                  i === at.year ? "border-white text-white" : "border-transparent text-white/65 hover:text-white",
                )}
              >
                {y.year}
              </button>
            ))}
            {!flat && (
              <a href="#todas-as-temporadas" className="ml-auto px-2 text-sm lg:ml-4 font-bold text-white/90 underline underline-offset-4 focus-visible:outline-white">
                Pular
              </a>
            )}
          </nav>
        </div>
      </div>
    </section>
  );
}
