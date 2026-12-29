import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Container } from "@/components/ui/Container";
import { NineTails, type TailInfo } from "@/components/tails/NineTails";
import { seasons } from "@/content/seasons";
import { robots } from "@/content/robots";
import { awards } from "@/content/awards";
import { seasonTeamCover } from "@/content/gallery";

export const metadata: Metadata = pageMeta({
  title: "As nove caudas",
  description: "A raposa da Nine Tails #9219 em 3D, com uma cauda para cada temporada: as vividas, a próxima e as que faltam.",
  path: "/tails",
});

const FIRST = 2023;
const tails: TailInfo[] = Array.from({ length: 9 }, (_, i) => {
  const year = FIRST + i;
  const s = seasons.find((x) => x.tail === i + 1);
  if (!s) return { year, state: "future", title: "Ainda por vir", text: "O contorno já está aqui. Quem vai montar esta cauda são os próximos integrantes da equipe.", robots: [], awards: [] };
  const cover = seasonTeamCover(s.slug);
  return {
    year,
    state: s.status === "completed" ? "done" : "building",
    title: s.game,
    text: s.status === "completed" ? s.headline : "Esta cauda está em montagem: o jogo aparece no kickoff, em 9 de janeiro.",
    robots: robots.filter((r) => r.seasonSlug === s.slug).map((r) => r.name),
    awards: awards.filter((a) => a.year === year).map((a) => a.title),
    href: `/seasons/${s.slug}`,
    photo: cover && { src: cover.src, alt: cover.caption, position: cover.position },
  };
});

/** O nome da equipe, contado temporada por temporada. */
export default function TailsPage() {
  return (
    <>
      <NineTails tails={tails} />
      <Container className="py-14">
        <p className="max-w-2xl text-lg">
          Na lenda, a raposa ganha uma cauda nova a cada etapa da vida, até chegar a nove. Aqui, cada temporada da FRC vira uma cauda. Já temos{" "}
          {tails.filter((t) => t.state === "done").length}, e a próxima está sendo montada agora.
        </p>
      </Container>
    </>
  );
}
