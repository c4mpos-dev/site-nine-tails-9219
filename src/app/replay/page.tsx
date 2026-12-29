import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { Container } from "@/components/ui/Container";
import { Replay, type ReplayEvent } from "@/components/replay/Replay";
import { matches } from "@/content/matches";
import { matchEvents, teamInfo } from "@/content/allies";
import { robots } from "@/content/robots";
import { completedSeasons } from "@/content/seasons";
import { byEvent } from "@/lib/matchStats";

export const metadata: Metadata = pageMeta({
  title: "Reviva a partida",
  description: `As ${matches.length} partidas da Nine Tails #9219 na quadra em 3D, com as alianças, o placar e o vídeo de cada uma.`,
  path: "/replay",
});

const events: ReplayEvent[] = Object.entries(matchEvents).flatMap(([key, e]) => {
  const list = byEvent(key);
  const robot = robots.find((r) => r.matchEvents?.includes(key));
  const field = completedSeasons.findIndex((s) => s.slug === e.season);
  if (!list.length || !robot || field < 0) return [];
  return [{ key, name: e.short, field, game: completedSeasons[field].game, robot: robot.slug, robotName: robot.name, matches: list }];
});
const info = Object.fromEntries(
  [...new Set(matches.flatMap((m) => [...m[3], ...m[4]]))].flatMap((n) => {
    const t = teamInfo(n);
    return t ? [[n, t]] : [];
  }),
);

/** Cada partida oficial da equipe, remontada na quadra do ano. */
export default function ReplayPage() {
  return (
    <>
      <div className="bg-brand text-brand-ink">
        <Container className="pt-8">
          <nav aria-label="Trilha" className="mb-3 flex gap-2 text-sm text-white/80">
            <Link href="/archive" className="hover:text-white">
              Mais
            </Link>
            <span aria-hidden>/</span>
            <span>Reviva a partida</span>
          </nav>
          <h1 className="heading text-4xl sm:text-6xl">Reviva a partida</h1>
          <p className="mt-2 max-w-3xl text-white/90">
            São {matches.length} partidas desde 2023. Escolha uma e a quadra daquele ano se monta com as duas alianças e o placar. Arraste para girar.
          </p>
        </Container>
      </div>
      <Replay events={events} info={info} />
    </>
  );
}
