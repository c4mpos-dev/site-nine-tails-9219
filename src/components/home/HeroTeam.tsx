"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Maximize2 } from "lucide-react";
import type { HeroPhoto } from "@/content/gallery";
import { Container } from "@/components/ui/Container";
import { cn } from "@/lib/cn";

const INTERVAL = 7000;

/** A moldura nunca é mais alta, em proporção, que uma foto 4:3; então pouco mais que a largura da tela basta. */
const SIZES = "(min-width:640px) 100vw, 113vw";

/**
 * Topo da home: a equipe inteira de cada temporada. A troca é uma faixa roxa que atravessa a tela
 * revelando a foto nova. Nada fica por cima da foto: o texto vai numa faixa embaixo, para ninguém sumir atrás dele.
 * No celular a moldura tem a proporção da foto, então a equipe aparece inteira.
 * Pausa com o mouse em cima (ou foco) e, com "reduzir movimento", troca sem animação e não troca sozinha.
 */
export function HeroTeam({ photos, children }: { photos: HeroPhoto[]; children: React.ReactNode }) {
  const [index, setIndex] = useState(photos.length - 1);
  const [prev, setPrev] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  // Troca sozinha só uma volta completa; depois fica parada (WCAG 2.2.2). Os botões continuam trocando.
  const [turns, setTurns] = useState(0);
  const reduce = useReducedMotion();
  const auto = !paused && !reduce && photos.length > 1 && turns < photos.length;

  const go = (i: number) => {
    if (i === index) return;
    setPrev(index);
    setIndex(i);
  };

  useEffect(() => {
    if (!auto) return;
    const id = setTimeout(() => {
      setPrev(index);
      setIndex((index + 1) % photos.length);
      setTurns((n) => n + 1);
    }, INTERVAL);
    return () => clearTimeout(id);
  }, [auto, index, photos.length]);

  const current = photos[index];
  const animate = prev !== null && !reduce;

  return (
    <section
      className="relative isolate overflow-hidden bg-band text-white"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative isolate aspect-[4/3] w-full overflow-hidden sm:aspect-[3/2] lg:aspect-[2/1] lg:max-h-[calc(100svh-15.5rem)]">
      {/* Camada de baixo: todas as fotos montadas (já carregadas); aparece só a anterior */}
      {photos.map((p, i) => (
        <Image
          quality={90}
          key={p.src}
          src={p.src}
          alt=""
          aria-hidden
          fill
          sizes={SIZES}
          loading="lazy"
          className={cn("-z-30 object-cover", i === (prev ?? index) ? "opacity-100" : "opacity-0")}
          style={{ objectPosition: p.position ?? "center" }}
        />
      ))}
      {/* Camada de cima: a foto atual, revelada pela faixa roxa e com um zoom lento */}
      <div
        key={`now-${index}`}
        className={cn("absolute inset-0 -z-20 overflow-hidden", animate && "animate-[hero-wipe_1.1s_cubic-bezier(.7,0,.2,1)_both]")}
      >
        <Image
          quality={90}
          src={current.src}
          alt={current.alt}
          fill
          sizes={SIZES}
          loading="eager"
          className={cn("object-cover", !reduce && "animate-[hero-kenburns_9s_ease-out_both]")}
          style={{ objectPosition: current.position ?? "center" }}
        />
      </div>

      {/* A faixa roxa que passa na troca */}
      {animate && (
        <div
          key={`band-${index}`}
          aria-hidden
          className="pointer-events-none absolute inset-y-[-10%] -z-10 w-[14%] -skew-x-12 animate-[hero-band_1.1s_cubic-bezier(.7,0,.2,1)_both] bg-gradient-to-r from-brand via-accent to-brand opacity-90"
        />
      )}

        <button
          type="button"
          data-zoom={current.src}
          data-zoom-caption={`Equipe ${current.year} · ${current.game}. ${current.caption}`}
          aria-label="Ver a foto inteira"
          title="Ver a foto inteira"
          className="absolute bottom-3 right-3 grid size-10 cursor-zoom-in place-items-center rounded-full bg-black/45 text-white transition-colors hover:bg-black/65"
        >
          <Maximize2 className="size-4" />
        </button>
      </div>

      <Container className="flex flex-col gap-6 pb-6 pt-6 lg:flex-row lg:items-end lg:justify-between lg:pb-5 lg:pt-5">
        <div>{children}</div>
        <div className="lg:max-w-[30rem]">
          <p className="text-sm text-white/80 lg:text-right" aria-live={auto ? "off" : "polite"}>
            <span className="font-bold text-white">
              Equipe {current.year} · {current.game}.
            </span>{" "}
            {current.caption}
          </p>
          <div className="mt-3 flex gap-1 lg:justify-end" role="group" aria-label="Foto da equipe por temporada">
            {photos.map((p, i) => {
              const active = i === index;
              return (
                <button
                  key={p.year}
                  type="button"
                  onClick={() => go(i)}
                  aria-pressed={active}
                  aria-label={`Equipe ${p.year}, ${p.game}`}
                  className={cn(
                    "group relative min-w-0 flex-1 overflow-hidden rounded-md px-2 pb-2.5 pt-2 text-left transition-colors sm:w-28 sm:flex-none sm:px-3",
                    active ? "bg-white/10" : "hover:bg-white/5",
                  )}
                >
                  <span className={cn("heading block text-lg leading-none", active ? "text-white" : "text-white/75 group-hover:text-white")}>{p.year}</span>
                  <span className={cn("mt-1 block truncate text-[11px]", active ? "text-band-accent" : "text-white/75")}>{p.game}</span>
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white/15">
                    <span
                      key={`${index}-${auto}`}
                      className={cn("block h-full bg-band-accent", active ? (auto ? "animate-[hero-progress_7s_linear_forwards]" : "w-full") : "w-0")}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
