import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { Container } from "@/components/ui/Container";
import { AllianceMap } from "@/components/alliances/AllianceMap";
import { network, ringOf, RINGS } from "@/lib/network";

const { nodes, regions } = network();

export const metadata: Metadata = pageMeta({
  title: "Rede de alianças",
  description: `As ${nodes.length} equipes que já jogaram com a Nine Tails #9219 ou contra ela em competições oficiais e off-seasons.`,
  path: "/alliances",
});

/** Quem já dividiu a quadra com a equipe, em volta da raposa. */
export default function AlliancesPage() {
  const allies = nodes.filter((n) => n.with > 0).length;
  return (
    <Container className="py-12 sm:py-16">
      <nav aria-label="Trilha" className="mb-6 flex gap-2 text-sm text-muted">
        <Link href="/archive" className="hover:text-fg">
          Mais
        </Link>
        <span aria-hidden>/</span>
        <span>Rede de alianças</span>
      </nav>
      <h1 className="heading text-5xl sm:text-7xl">Quem já jogou com a gente</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        Na FRC, a equipe que está contra você de manhã pode ser sua aliada à tarde. São {nodes.length} equipes até aqui, e {allies} delas já vestiram a nossa cor de aliança.
      </p>
      <div className="mt-12">
        <AllianceMap nodes={nodes} regions={regions} rings={RINGS.map((n) => ({ n, d: ringOf(n) }))} />
      </div>
      <p className="mt-6 max-w-2xl text-sm text-muted">
        Fonte: partidas oficiais e off-seasons registrados no The Blue Alliance. As equipes de demonstração, usadas para completar alianças em off-seasons, ficaram de fora.
      </p>
    </Container>
  );
}
