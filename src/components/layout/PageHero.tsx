import Link from "next/link";
import { Maximize2 } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Kicker } from "@/components/ui/Kicker";
import { HeroBackdrop, HeroFade, HeroTitle } from "./HeroMotion";

/**
 * Topo das páginas internas: o texto na faixa roxa e a foto limpa ao lado (no celular, em cima), sem nada por cima dela.
 * Sem foto, vira uma faixa clara. O botão no canto mostra a foto inteira.
 * A foto abre com zoom lento e desce devagar ao rolar; o título sobe palavra por palavra.
 */
export function PageHero({
  kicker,
  title,
  lead,
  crumbs,
  image,
  children,
}: {
  kicker?: string;
  title: React.ReactNode;
  lead?: React.ReactNode;
  crumbs?: Array<{ href: string; label: string }>;
  image?: { src: string; alt: string; credit?: string; position?: string; /** foto panorâmica: fica inteira em cima do texto, também no computador */ wide?: boolean };
  children?: React.ReactNode;
}) {
  return (
    <section className={`relative isolate overflow-hidden ${image ? "bg-band text-white " + (image.wide ? "" : "lg:grid lg:min-h-[30rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]") : "border-b border-line bg-tint text-fg"}`}>
      {image && (
        <div className={image.wide ? "relative aspect-[2.2/1] max-h-[32rem] w-full" : "relative aspect-[3/2] sm:aspect-[2/1] lg:order-2 lg:aspect-auto"}>
          <HeroBackdrop wide={image.wide} src={image.src} alt={image.alt} position={image.position} />
          <div className="absolute bottom-3 right-3 flex items-center gap-3">
            {image.credit && <p className="rounded bg-black/45 px-2 py-1 text-[0.65rem] text-white/85">Foto: {image.credit}</p>}
            <button
              type="button"
              data-zoom={image.src}
              data-zoom-caption={image.alt}
              aria-label="Ver a foto inteira"
              title="Ver a foto inteira"
              className="grid size-9 cursor-zoom-in place-items-center rounded-full bg-black/45 text-white transition-colors hover:bg-black/65"
            >
              <Maximize2 className="size-4" />
            </button>
          </div>
        </div>
      )}
      {/* Com foto, a coluna do texto começa na mesma linha do resto da página (72rem centralizado) */}
      <Container className={image?.wide ? "py-10 sm:py-14" : image ? "py-10 sm:py-14 lg:mx-0 lg:flex lg:max-w-none lg:flex-col lg:justify-center lg:pl-[max(1.5rem,calc((210%-72rem)/2+1.5rem))] lg:pr-6" : "py-16 sm:py-24"}>
        {crumbs && (
          <nav aria-label="Trilha" className={`mb-6 flex flex-wrap gap-2 text-sm ${image ? "text-white/75" : "text-muted"}`}>
            <Link href="/" className={image ? "hover:text-white" : "hover:text-fg"}>
              Início
            </Link>
            {crumbs.map((c) => (
              <span key={c.href} className="flex gap-2">
                <span aria-hidden>/</span>
                <Link href={c.href} className={image ? "hover:text-white" : "hover:text-fg"}>
                  {c.label}
                </Link>
              </span>
            ))}
          </nav>
        )}
        {kicker && (
          <Kicker className="!text-band-accent" line="bg-band-accent">
            {kicker}
          </Kicker>
        )}
        <HeroTitle className={`heading mt-3 max-w-4xl text-5xl ${image ? "sm:text-6xl lg:text-[3.4rem] xl:text-6xl" : "sm:text-7xl"}`}>{title}</HeroTitle>
        <HeroFade>
          {lead && <p className={`mt-5 max-w-2xl text-lg leading-relaxed ${image ? "text-white/80" : "text-muted"}`}>{lead}</p>}
          {children}
        </HeroFade>
      </Container>
    </section>
  );
}
