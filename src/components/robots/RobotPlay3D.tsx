"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { PlaySlug } from "./robotPlays";

/**
 * O robô em 3D repetindo uma jogada curta na quadra do ano dele. O three.js só é baixado quando o
 * bloco chega perto da tela. Com "reduzir movimento", fica parado no meio da jogada.
 */
export function RobotPlay3D({ slug, label, className }: { slug: PlaySlug; label: string; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dispose = () => {};
    let gone = false;
    const start = async () => {
      const { createRobotPlay } = await import("./robotPlays");
      if (gone) return;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const made = await createRobotPlay(el, slug, still, () => setReady(false));
      if (gone) return made.dispose();
      if (process.env.NODE_ENV === "development") Object.assign(window, { robotPlay: made });
      dispose = made.dispose;
      setReady(true);
    };
    const lazy = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        lazy.disconnect();
        start().catch(() => {});
      },
      { rootMargin: "300px" },
    );
    lazy.observe(el);
    return () => {
      gone = true;
      lazy.disconnect();
      dispose();
    };
  }, [slug]);

  return (
    <div className={cn("overflow-hidden rounded-md bg-brand", className)}>
      <div ref={host} role="img" aria-label={label} className={cn("size-full transition-opacity duration-700 [&>canvas]:size-full", ready ? "opacity-100" : "opacity-0")} />
    </div>
  );
}
