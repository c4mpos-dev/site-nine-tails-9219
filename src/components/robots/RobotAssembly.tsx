"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";
import type { AssemblyScene } from "./assemblyScene";

/** Etapas da montagem, na mesma ordem de `STAGES` em assemblyScene.ts. A última dura o dobro: é a jogada. */
const STEPS: { title: string; text: string; flatText?: string }[] = [
  {
    title: "Todo robô começa no chão",
    text: "Em janeiro a FIRST revela o jogo, e a equipe tem poucas semanas para chegar a um robô. Role e monte o Tank Tails, o nosso primeiro.",
    flatText: "Em janeiro a FIRST revela o jogo, e a equipe tem poucas semanas para chegar a um robô. Estas são as etapas do Tank Tails, o nosso primeiro.",
  },
  { title: "O chassi", text: "Tubos de alumínio formam a base. Tudo o que vem depois é preso aqui." },
  { title: "A tração", text: "Quatro motores ficam no meio, e correias levam a força até as rodas das pontas. Para fazer curva, um lado anda mais que o outro, como num tanque." },
  { title: "Energia, código e ar", text: "A bateria alimenta os motores, o roboRIO roda o nosso programa e o ar comprimido move a garra." },
  { title: "A torre", text: "Colunas em triângulo aguentam o peso do braço. O guincho puxa a corda que o levanta." },
  { title: "O braço e a garra", text: "O braço estica como um telescópio para alcançar longe. Na ponta, a garra segura cones e cubos." },
  { title: "Os bumpers", text: "A proteção para as batidas, com o nosso número em todos os lados." },
  {
    title: "Pronto para a arena",
    text: "Pegar o cone, levantar o braço, encostar na haste e soltar. Com ele a raposa foi de Brasília ao Mundial de Houston, em 2023.",
  },
];
const LAST = 9;

const LABELS = [
  { part: "drive_motor_Lb", stage: 2, text: "Motor", dx: -70, dy: -90 },
  { part: "drive_belt_Lf", stage: 2, text: "Correia", dx: 90, dy: -80 },
  { part: "battery", stage: 3, text: "Bateria", dx: 30, dy: -120 },
  { part: "roborio", stage: 3, text: "roboRIO", dx: 130, dy: 40 },
  { part: "air_tank", stage: 3, text: "Tanque de ar", dx: -120, dy: -40 },
  { part: "winch_drum", stage: 4, text: "Guincho", dx: -100, dy: -50 },
  { part: "arm_stage1_tube", stage: 5, text: "Braço", dx: 50, dy: -110 },
  { part: "claw_body", stage: 5, text: "Garra", dx: 60, dy: -80 },
];

const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * O Tank Tails montado pela rolagem: as peças começam arrumadas no chão da oficina e vão para o lugar
 * etapa por etapa, até o robô pontuar. Com "reduzir movimento" (ou sem WebGL) vira uma seção comum,
 * com o robô pronto e as etapas em lista.
 */
export function RobotAssembly() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const still = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
  const flat = still || failed;

  useEffect(() => {
    const el = section.current;
    const box = host.current;
    if (!el || !box || failed) return;
    let scene: AssemblyScene | undefined;
    let gone = false;

    const sync = () => {
      const r = el.getBoundingClientRect();
      const run = r.height - (stage.current?.offsetHeight ?? 0);
      const u = run > 0 ? Math.min(1, Math.max(0, -r.top / run)) * LAST : 0;
      scene?.setTarget(u);
      setStep(Math.min(STEPS.length - 1, Math.floor(u + 0.05)));
    };
    const load = async () => {
      const { createAssembly } = await import("./assemblyScene");
      if (gone) return;
      const made = await createAssembly(box, {
        labels: [...(tags.current?.children ?? [])] as HTMLElement[],
        still,
        onLost: () => setFailed(true),
      });
      if (gone) return made.dispose();
      scene = made;
      sync();
      setReady(true);
    };
    // O three.js e o modelo só são baixados quando a seção está chegando
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        load().catch(() => !gone && setFailed(true));
      },
      { rootMargin: "100% 0px" },
    );
    near.observe(el);
    if (!still) window.addEventListener("scroll", sync, { passive: true });

    return () => {
      gone = true;
      near.disconnect();
      window.removeEventListener("scroll", sync);
      scene?.dispose();
      setReady(false);
    };
  }, [still, failed]);

  return (
    <section
      ref={section}
      aria-label="A montagem do Tank Tails"
      className="relative bg-brand text-brand-ink"
      style={flat ? undefined : { height: `${LAST * 70 + 100}svh` }}
    >
      <div ref={stage} className={cn("overflow-hidden", flat ? "space-y-12 pb-16" : "sticky top-0 h-svh")}>
        <div
          ref={host}
          role="img"
          aria-label="Modelo 3D do Tank Tails, o primeiro robô da Nine Tails"
          className={cn(
            "pointer-events-none transition-opacity duration-700 [&>canvas]:size-full",
            flat ? "relative h-[70svh]" : "absolute inset-0",
            ready || failed ? "opacity-100" : "opacity-0",
          )}
        >
          {failed && (
            <Image quality={90} src="/team/robo-tank-tails.webp" alt="" fill sizes="100vw" className="object-cover object-[50%_60%]" />
          )}
        </div>

        {!flat && (
          <>
            {/* Mantém o texto legível quando uma peça passa por trás */}
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-t from-brand from-65% to-transparent lg:from-78% lg:inset-y-0 lg:right-auto lg:h-full lg:w-[46%] lg:bg-gradient-to-r"
              style={{ opacity: step === 0 ? 0 : 1, transition: "opacity .5s" }}
            />
            <div ref={tags} aria-hidden className="pointer-events-none absolute inset-0 hidden md:block">
              {LABELS.map((l) => (
                <div
                  key={l.part}
                  data-part={l.part}
                  data-stage={l.stage}
                  className="absolute left-0 top-0 opacity-0 transition-opacity duration-300"
                >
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
            </div>
          </>
        )}

        <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6", !flat && "pointer-events-none absolute inset-x-0 bottom-0 top-0")}>
          <ol className={cn(flat ? "grid gap-8 sm:grid-cols-2 lg:grid-cols-4" : "relative h-full")}>
            {STEPS.map((s, i) => {
              const Title = i === 0 ? "h2" : "h3";
              const on = flat || i === step;
              return (
                <li
                  key={s.title}
                  className={cn(
                    !flat && "absolute bottom-16 left-0 max-w-md transition duration-500 lg:bottom-[14%] lg:w-[36%]",
                    !flat && (on ? "opacity-100" : i < step ? "-translate-y-4 opacity-0" : "translate-y-4 opacity-0"),
                  )}
                >
                  <Title className={cn("heading", flat ? "text-3xl" : "text-4xl sm:text-5xl lg:text-6xl")}>{s.title}</Title>
                  <p className="mt-3 text-base leading-relaxed text-white/90 sm:text-lg">{flat ? (s.flatText ?? s.text) : s.text}</p>
                  {i === STEPS.length - 1 && (
                    <Link
                      href="/robots/tank-tails"
                      tabIndex={on ? undefined : -1}
                      className={cn("mt-4 inline-block font-bold underline underline-offset-4", on && "pointer-events-auto")}
                    >
                      Conheça o Tank Tails
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
          {!flat && (
            <a
              href="#depois-da-montagem"
              className={cn(
                "pointer-events-auto absolute bottom-5 left-4 text-sm font-bold text-white/90 underline underline-offset-4 transition-opacity focus-visible:outline-white sm:left-6",
                step === STEPS.length - 1 && "pointer-events-none opacity-0",
              )}
            >
              Pular a montagem
            </a>
          )}
        </div>
      </div>
      <span id="depois-da-montagem" className="absolute bottom-0" />
    </section>
  );
}
