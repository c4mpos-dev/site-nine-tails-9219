"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";
import type { GlobeScene, Stop } from "./globe";

export type GlobeTrip = Stop & {
  key: string;
  date: string;
  city: string;
  event: string;
  result: string;
  roundTrip: number;
  photo?: { src: string; alt: string; position?: string };
};

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * As viagens de competição num globo, uma por trecho de rolagem: o avião (ou o ônibus, nas cidades
 * perto) sai de Resende e, ao chegar, aparece o que aconteceu lá. Sem movimento ou sem 3D, vira lista.
 */
export function TripGlobe({ trips, home, totalKm }: { trips: GlobeTrip[]; home: { city: string; lat: number; lon: number }; totalKm: number }) {
  const N = trips.length;
  const LAST = N + 0.8;
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const scene = useRef<GlobeScene>(undefined);
  const [at, setAt] = useState({ i: 0, there: false });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const still = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
  const flat = still || failed;

  useEffect(() => {
    const [el, box] = [section.current, host.current];
    if (!el || !box || flat) return;
    let gone = false;
    const sync = (jump = false) => {
      const r = el.getBoundingClientRect();
      const run = r.height - (stage.current?.offsetHeight ?? 0);
      const u = r.top > 0 ? -0.6 * Math.min(1, r.top / window.innerHeight) : Math.min(1, -r.top / Math.max(1, run)) * LAST;
      scene.current?.setTarget(u, jump);
      const i = Math.min(N, Math.max(0, Math.floor(u)));
      const there = i === N || u - i > 0.56;
      setAt((o) => (o.i === i && o.there === there ? o : { i, there }));
    };
    const onScroll = () => sync();
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        import("./globe")
          .then(({ createGlobe }) =>
            createGlobe(box, { home, stops: trips, labels: [...(labels.current?.children ?? [])] as HTMLElement[], still: false, onLost: () => setFailed(true) }),
          )
          .then((made) => {
            if (gone) return made.dispose();
            scene.current = made;
            sync(true);
            setReady(true);
          })
          .catch(() => !gone && setFailed(true));
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      gone = true;
      near.disconnect();
      window.removeEventListener("scroll", onScroll);
      scene.current?.dispose();
      scene.current = undefined;
      setReady(false);
    };
  }, [flat, trips, home, N, LAST]);

  const go = (i: number) => {
    const el = section.current!;
    const run = el.offsetHeight - (stage.current?.offsetHeight ?? 0);
    const u = i === N ? LAST : i + 0.8;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + (run * u) / LAST, behavior: "smooth" });
  };

  // Reduzir movimento ou sem 3D: as mesmas paradas, em lista
  if (flat)
    return (
      <section aria-label="As viagens, em ordem" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {trips.map((t) => (
            <li key={t.key}>
              {t.photo && (
                <div className="relative mb-3 aspect-[3/2] overflow-hidden rounded-lg">
                  <Image quality={90} src={t.photo.src} alt={t.photo.alt} fill sizes="(min-width:1024px) 22rem, 90vw" className="object-cover" style={{ objectPosition: t.photo.position }} />
                </div>
              )}
              <p className="text-muted">{t.date}</p>
              <h2 className="heading text-3xl">{t.city}</h2>
              <p>
                {t.event}. {t.result}.
              </p>
              <Link href={`/competitions/${t.key}`} className="text-link mt-1 inline-block">
                Ver a competição
              </Link>
            </li>
          ))}
        </ol>
      </section>
    );

  return (
    <section ref={section} aria-label="As viagens no mapa" className="relative" style={{ height: `${LAST * 70 + 100}svh` }}>
      <div ref={stage} className="sticky top-0 h-svh overflow-hidden">
        <div
          ref={host}
          role="img"
          aria-label="Globo com as rotas da equipe saindo de Resende"
          className={cn("pointer-events-none absolute inset-0 transition-opacity duration-700 [&>canvas]:size-full", ready ? "opacity-100" : "opacity-0")}
        />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-t from-bg from-75% to-transparent lg:inset-y-0 lg:right-auto lg:h-full lg:w-[45%] lg:bg-gradient-to-r lg:from-75%" />
        <div ref={labels} aria-hidden className="pointer-events-none absolute inset-0">
          {[home.city, ...trips.map((t) => t.city)].map((c, i) => (
            <div key={i} className="absolute left-0 top-0 opacity-0 transition-opacity duration-300">
              <span className={cn("absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded px-2 py-1 text-sm font-bold text-white", i ? "bg-brand" : "bg-brand-strong")}>{c}</span>
            </div>
          ))}
        </div>

        <div className="pointer-events-none absolute inset-0 mx-auto w-full max-w-6xl px-4 sm:px-6">
          <ol className="absolute inset-x-4 bottom-20 grid sm:inset-x-6 lg:bottom-auto lg:top-1/2 lg:w-[21.5rem] lg:-translate-y-1/2">
            {trips.map((t, i) => {
              const on = i === at.i;
              return (
                <li key={t.key} className={cn("col-start-1 row-start-1 self-end transition duration-500 lg:self-center", on ? "opacity-100" : cn("invisible opacity-0", i < at.i ? "-translate-y-4" : "translate-y-4"))}>
                  <p className="text-lg text-muted">{t.date}</p>
                  <h2 className="heading text-5xl sm:text-6xl">{t.city}</h2>
                  <p className="mt-2 text-lg">
                    {t.event}, a {t.roundTrip.toLocaleString("pt-BR")} km de ida e volta.
                  </p>
                  <div className={cn("transition duration-500", at.there ? "opacity-100" : "translate-y-3 opacity-0")}>
                    {t.photo && (
                      <div className="relative mt-4 hidden aspect-[3/2] overflow-hidden rounded-lg sm:block sm:max-w-sm lg:max-w-none">
                        <Image quality={90} src={t.photo.src} alt={t.photo.alt} fill sizes="22rem" className="object-cover" style={{ objectPosition: t.photo.position }} />
                      </div>
                    )}
                    <p className="mt-3 font-bold">{t.result}</p>
                    <Link href={`/competitions/${t.key}`} className={cn("text-link mt-1 inline-block", on && "pointer-events-auto")}>
                      Ver a competição
                    </Link>
                  </div>
                </li>
              );
            })}
            <li className={cn("col-start-1 row-start-1 self-end transition duration-500 lg:self-center", at.i === N ? "opacity-100" : "invisible translate-y-4 opacity-0")}>
              <h2 className="heading text-5xl sm:text-6xl">{totalKm.toLocaleString("pt-BR")} km</h2>
              <p className="mt-3 text-lg">
                Somando ida e volta das {N} competições. A próxima parada sai depois do kickoff da Biocore, em janeiro.
              </p>
            </li>
          </ol>

          <nav aria-label="Escolher a viagem" className="pointer-events-auto absolute bottom-6 left-4 right-4 flex items-center gap-1 sm:left-6 lg:bottom-8">
            {[...trips.map((t) => `${t.city}, ${t.date}`), "Todas as rotas"].map((name, i) => (
              <button key={name} type="button" onClick={() => go(i)} aria-label={name} title={name} aria-current={i === at.i ? "true" : undefined} className="group grid h-11 w-6 cursor-pointer place-items-center sm:w-7">
                <span className={cn("block h-1.5 w-full rounded-full transition-colors", i <= at.i ? "bg-brand" : "bg-brand/20 group-hover:bg-brand/50")} />
              </button>
            ))}
            <a href="#painel" className="ml-auto text-sm font-bold underline underline-offset-4 lg:ml-4">
              Pular
            </a>
          </nav>
        </div>
      </div>
    </section>
  );
}
