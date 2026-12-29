"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { cn } from "@/lib/cn";
import type { Tour } from "@/content/tours";
import type { AnswerScene } from "./answerScene";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => x * x * (3 - 2 * x);
/** Em cada parada a imagem descansa primeiro; o resto do trecho é a passagem para a próxima. */
const REST = 0.5;
/** As fotos são vistas de perto, então pedem um arquivo maior que a moldura. */
const SIZES = "(min-width:1024px) 130vw, 220vw";

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** Tempo da jogada conforme a rolagem dentro das paradas em 3D: [paradas andadas, t]. */
const PLAY: [number, number][] = [[-0.5, 0.38], [0.1, 0.392], [0.6, 0.445], [1, 0.475], [1.95, 0.665], [2.25, 0.765], [2.9, 1]];
const playAt = (p: number) => {
  if (p <= PLAY[0][0]) return PLAY[0][1];
  for (let i = 1; i < PLAY.length; i++) {
    const [[a, x], [b, y]] = [PLAY[i - 1], PLAY[i]];
    if (p < b) return x + ((y - x) * (p - a)) / (b - a);
  }
  return PLAY[PLAY.length - 1][1];
};

/**
 * O topo da página de um robô: a foto real fica presa na tela e a rolagem leva de peça em peça, até a
 * última foto virar a jogada em 3D. Com "reduzir movimento", as paradas aparecem em lista, sem a cena.
 * Sem 3D, a última foto continua na tela e o texto conta a jogada.
 */
export function RobotTour({ tour, kicker, tagline, children }: { tour: Tour; kicker: string; tagline: string; children?: React.ReactNode }) {
  const { photos, stops } = tour;
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const pins = useRef<(HTMLDivElement | null)[]>([]);
  const host = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const still = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
  const total = stops.reduce((n, s) => n + (s.weight ?? 1), 0);
  const first3d = stops.findIndex((s) => s.photo === undefined);

  useEffect(() => {
    const el = section.current;
    const box = frame.current;
    if (!el || !box || still) return;
    let scene: AnswerScene | undefined;
    let asked = false;
    let gone = false;
    let raf = 0;
    let last = 0;
    let now = -1;
    let target = 0;

    const load = async () => {
      asked = true;
      const { createAnswerScene } = await import("./answerScene");
      if (gone || !host.current) return;
      const lost = () => {
        scene = undefined;
        if (host.current) host.current.style.opacity = "0";
      };
      const made = await createAnswerScene(host.current, lost);
      if (gone) return made.dispose();
      scene = made;
      draw();
    };

    const draw = () => {
      const [fw, fh] = [box.clientWidth, box.clientHeight];
      const i = Math.min(stops.length - 1, Math.floor(now));
      const next = Math.min(stops.length - 1, i + 1);
      const k = next === i ? 0 : ease(clamp01((now - i - REST) / (1 - REST)));
      const [a, b] = [stops[i], stops[next]];

      const place = (n: number, [x, y]: [number, number], zoom: number, opacity: number) => {
        const layer = layers.current[n];
        if (!layer) return;
        const { w, h } = photos[n];
        const s = Math.max(fw / w, fh / h) * zoom;
        // A foto nunca descola das bordas da moldura
        const left = Math.min(0, Math.max(fw - w * s, fw / 2 - x * w * s));
        const top = Math.min(0, Math.max(fh - h * s, fh / 2 - y * h * s));
        layer.style.transform = `translate3d(${left}px, ${top}px, 0) scale(${s})`;
        layer.style.opacity = String(opacity);
        stops.forEach((stop, m) => {
          const pin = pins.current[m];
          if (!pin || stop.photo !== n) return;
          pin.style.transform = `translate(${left + (stop.pin?.at[0] ?? 0) * w * s}px, ${top + (stop.pin?.at[1] ?? 0) * h * s}px)`;
        });
      };
      photos.forEach((_, n) => {
        const layer = layers.current[n];
        if (layer && n !== a.photo && n !== b.photo) layer.style.opacity = "0";
      });
      const [za, zb] = [a.zoom ?? 1, b.zoom ?? 1];
      if (a.photo !== undefined && a.photo === b.photo) {
        const [p, q] = [a.at!, b.at!];
        place(a.photo, [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], za * (zb / za) ** k, 1);
      } else {
        // Entre fotos diferentes, a que sai continua chegando perto e a outra aparece por cima
        if (a.photo !== undefined) place(a.photo, a.at!, za * (1 + 0.12 * k), 1);
        if (b.photo !== undefined) place(b.photo, b.at!, zb * (1.12 - 0.12 * k), k);
      }
      // Quando a cena não carrega, a última foto segura a tela até o fim
      const lastPhoto = stops[first3d - 1];
      if (first3d > 0 && i >= first3d && lastPhoto.photo !== undefined) place(lastPhoto.photo, lastPhoto.at!, (lastPhoto.zoom ?? 1) * 1.12, 1);

      stops.forEach((_, m) => {
        const pin = pins.current[m];
        if (pin) pin.style.opacity = String(m === i ? clamp01(1 - k * 5) : m === next ? clamp01(k * 5 - 4) : 0);
      });
      if (host.current) {
        const show = !scene || first3d < 0 ? 0 : i >= first3d ? 1 : next === first3d ? k : 0;
        host.current.style.opacity = String(show);
        if (show > 0) scene?.draw(playAt(now - first3d));
      }
      setStep(k > 0.5 ? next : i);
    };

    const loop = (time: number) => {
      // O primeiro quadro pode vir com a hora um pouco antes do evento de rolagem
      const dt = Math.min(0.05, Math.max(0, (time - last) / 1000));
      last = time;
      now += (target - now) * (1 - Math.exp(-dt * 7));
      const rest = Math.abs(target - now) < 0.0008;
      if (rest) now = target;
      draw();
      raf = rest ? 0 : requestAnimationFrame(loop);
    };
    const sync = () => {
      const r = el.getBoundingClientRect();
      const run = r.height - (stage.current?.offsetHeight ?? 0);
      let left = clamp01(-r.top / Math.max(1, run)) * total;
      let p = 0;
      for (const s of stops) {
        const w = s.weight ?? 1;
        p += Math.min(1, left / w);
        left -= w;
        if (left <= 0) break;
      }
      target = p;
      if (p > 1 && first3d >= 0 && !asked) load().catch(() => {});
      if (now < 0) {
        now = target;
        draw();
      } else if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    const ro = new ResizeObserver(() => now >= 0 && draw());
    ro.observe(box);
    window.addEventListener("scroll", sync, { passive: true });
    sync();
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", sync);
      scene?.dispose();
    };
  }, [still, photos, stops, total, first3d]);

  const opening = (
    <>
      <p className="font-bold text-accent">{kicker}</p>
      <h1 className="heading mt-2 text-6xl sm:text-7xl lg:text-8xl">{stops[0].title}</h1>
      <p className="mt-3 max-w-sm text-lg leading-relaxed text-muted lg:text-xl">{tagline}</p>
      {children}
    </>
  );

  if (still)
    return (
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        {opening}
        <ol className="mt-10 grid gap-10 sm:grid-cols-2">
          {stops.slice(1).map((s) => (
            <li key={s.title}>
              {s.photo !== undefined && (
                <div className="relative mb-4 aspect-[4/3] overflow-hidden rounded-md bg-surface">
                  <Image
                    quality={90}
                    src={photos[s.photo].src}
                    alt={photos[s.photo].alt}
                    fill
                    sizes="(min-width:640px) 50vw, 100vw"
                    className="object-cover"
                    style={{ objectPosition: `${s.at![0] * 100}% ${s.at![1] * 100}%` }}
                  />
                </div>
              )}
              <h2 className="heading text-3xl">{s.title}</h2>
              <p className="mt-2 text-lg leading-relaxed text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    );

  return (
    <section ref={section} aria-label={`${stops[0].title}, peça por peça`} className="relative -mt-16" style={{ height: `${total * 80 + 100}svh` }}>
      <div ref={stage} className="sticky top-0 h-svh overflow-hidden bg-bg">
        <div ref={frame} className="absolute inset-x-0 top-16 h-[52svh] overflow-hidden bg-brand lg:bottom-0 lg:left-[41%] lg:h-auto">
          {/* A mesma primeira foto, já no lugar enquanto o código carrega */}
          <Image
            quality={90}
            src={photos[0].src}
            alt=""
            fill
            sizes={SIZES}
            loading="eager"
            fetchPriority="high"
            className="object-cover"
            style={{ objectPosition: `${stops[0].at![0] * 100}% ${stops[0].at![1] * 100}%` }}
          />
          {photos.map((p, n) => (
            <div
              key={p.src}
              ref={(o) => {
                layers.current[n] = o;
              }}
              className="absolute left-0 top-0 origin-top-left will-change-transform"
              style={{ width: p.w, height: p.h, opacity: 0 }}
            >
              <Image quality={90} src={p.src} alt={p.alt} width={p.w} height={p.h} sizes={SIZES} loading={n ? "lazy" : "eager"} className="size-full" />
            </div>
          ))}
          <div ref={host} role="img" aria-label="A jogada do robô em 3D" className="pointer-events-none absolute inset-0 bg-brand opacity-0 [&>canvas]:size-full" />
          {stops.map((s, m) =>
            s.pin ? (
              <div
                key={s.title}
                ref={(o) => {
                  pins.current[m] = o;
                }}
                aria-hidden
                className="absolute left-0 top-0 opacity-0"
              >
                <span className="absolute -left-2 -top-2 size-4 rounded-full border-2 border-white bg-brand shadow-md" />
                <span className="absolute left-4 top-0 -translate-y-1/2 whitespace-nowrap rounded bg-white px-2 py-1 text-sm font-bold text-brand-strong shadow-md">{s.pin.label}</span>
              </div>
            ) : null,
          )}
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 top-[calc(4rem+52svh)] mx-auto w-full max-w-6xl px-4 sm:px-6 lg:inset-y-0 lg:top-0">
          <ol className="grid h-full pt-6 lg:w-[36%] lg:content-center lg:pt-16">
            {stops.map((s, m) => (
              <li
                key={s.title}
                className={cn(
                  "col-start-1 row-start-1 transition duration-500 lg:self-center",
                  m === step ? "opacity-100" : cn("invisible opacity-0", m < step ? "-translate-y-4" : "translate-y-4"),
                  m === step && !m && "[&_a]:pointer-events-auto",
                )}
              >
                {m ? (
                  <>
                    <h2 className="heading text-4xl sm:text-5xl lg:text-6xl">{s.title}</h2>
                    <p className="mt-3 max-w-sm text-lg leading-relaxed text-muted lg:mt-4 lg:text-xl">{s.text}</p>
                  </>
                ) : (
                  opening
                )}
              </li>
            ))}
          </ol>
          <a href="#ficha" className="pointer-events-auto absolute bottom-5 left-4 text-sm font-bold underline underline-offset-4 sm:left-6 lg:bottom-8">
            Pular para a ficha
          </a>
        </div>
      </div>
    </section>
  );
}
