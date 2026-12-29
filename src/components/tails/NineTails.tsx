"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";
import type { FoxScene, TailState } from "./fox";

export type TailInfo = {
  year: number;
  state: TailState;
  title: string;
  text: string;
  robots: string[];
  awards: string[];
  href?: string;
  photo?: { src: string; alt: string; position?: string };
};

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** A raposa com uma cauda por temporada. Escolher uma cauda conta aquele ano. */
export function NineTails({ tails }: { tails: TailInfo[] }) {
  const host = useRef<HTMLDivElement>(null);
  const tips = useRef<HTMLDivElement>(null);
  const scene = useRef<FoxScene>(undefined);
  const [at, setAt] = useState(0);
  const [state, setState] = useState<"wait" | "on" | "off">("wait");
  const still = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
  const states = tails.map((t) => t.state).join();

  useEffect(() => {
    const box = host.current;
    if (!box) return;
    let gone = false;
    import("./fox")
      .then(({ createFox }) =>
        createFox(box, { tails: states.split(",") as TailState[], buttons: [...(tips.current?.children ?? [])] as HTMLElement[], still, onPick: setAt, onLost: () => setState("off") }),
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
  }, [still, states]);

  useEffect(() => {
    if (state === "on") scene.current?.select(at);
  }, [at, state]);

  const t = tails[at];
  return (
    <section className={cn("relative overflow-hidden bg-brand text-brand-ink lg:min-h-[42rem]", state !== "off" && "lg:h-[calc(100svh-4rem)]")} aria-label="As nove caudas">
      <div className={cn("relative h-[44svh] min-h-80 lg:absolute lg:inset-0 lg:h-full", state === "off" && "hidden lg:block")}>
        <div ref={host} role="img" aria-label="Raposa de metal com nove caudas" className={cn("absolute inset-0 transition-opacity duration-700 [&>canvas]:size-full", state === "on" ? "opacity-100" : "opacity-0")} />
        {state === "off" && <Image src="/brand/emblem.webp" alt="" width={640} height={584} className="absolute right-[8%] top-1/2 hidden w-[42%] -translate-y-1/2 lg:block" />}
        <div ref={tips} className={cn("pointer-events-none absolute inset-0", state !== "on" && "invisible")}>
          {tails.map((x, i) => (
            <div key={x.year} className="absolute left-0 top-0">
              <button
                type="button"
                onClick={() => setAt(i)}
                aria-pressed={i === at}
                aria-label={`Cauda ${i + 1}, ${x.year}`}
                className={cn(
                  "heading pointer-events-auto absolute grid min-h-8 min-w-9 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-md px-1 text-sm sm:min-h-9 sm:min-w-12 sm:px-2 tabular-nums transition-colors focus-visible:outline-white sm:text-xl",
                  i === at ? "bg-white text-brand" : x.state === "future" ? "bg-brand/70 text-white/80 hover:bg-brand-strong" : "bg-brand-strong text-white hover:bg-white hover:text-brand",
                )}
              >
                {x.year}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="pointer-events-none relative mx-auto flex h-full max-w-6xl flex-col px-4 pb-10 pt-8 sm:px-6 lg:justify-center lg:py-10">
        <div className="pointer-events-auto lg:w-[21.5rem]">
          <h1 className="heading text-4xl sm:text-5xl">Uma cauda por temporada</h1>
          <div aria-live="polite" className="mt-6">
            <p className="heading text-2xl text-band-accent">{t.year}</p>
            <h2 className="heading text-5xl">{t.title}</h2>
            <p className="mt-2 text-lg text-white/90">{t.text}</p>
            {t.photo && (
              <div className="relative mt-4 aspect-[2/1] overflow-hidden rounded-lg">
                <Image quality={90} key={t.photo.src} src={t.photo.src} alt={t.photo.alt} fill sizes="(min-width:1024px) 22rem, 92vw" className="object-cover" style={{ objectPosition: t.photo.position }} />
              </div>
            )}
            {t.robots.length > 0 && (
              <p className="mt-4">
                <strong>{t.robots.length > 1 ? "Robôs" : "Robô"}:</strong> {t.robots.join(" e ")}
              </p>
            )}
            {t.awards.length > 0 && (
              <p className="mt-1">
                <strong>{t.awards.length > 1 ? "Prêmios" : "Prêmio"}:</strong> {t.awards.join(", ")}
              </p>
            )}
            {t.href && (
              <Link href={t.href} className="mt-4 inline-block font-bold underline underline-offset-4 focus-visible:outline-white">
                Ver a temporada {t.year}
              </Link>
            )}
          </div>
          {state === "off" && (
            <div className="mt-6 flex flex-wrap gap-2">
              {tails.map((x, i) => (
                <button key={x.year} type="button" aria-pressed={i === at} onClick={() => setAt(i)} className={cn("min-h-11 cursor-pointer rounded-md px-3 font-bold", i === at ? "bg-white text-brand" : "bg-white/20")}>
                  {x.year}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
