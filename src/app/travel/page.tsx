import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { FlapText } from "@/components/archive/FlapText";
import { TripGlobe, type GlobeTrip } from "@/components/travel/TripGlobe";
import { distanceKm, home, roundTripKm, trips } from "@/content/trips";
import { competitions } from "@/lib/events";

export const metadata: Metadata = pageMeta({
  title: "Viagens",
  description: "As viagens da Nine Tails #9219 para as competições oficiais da FIRST e os off-seasons, saindo de Resende: de Brasília a Houston.",
  path: "/travel",
});

const photos: Record<string, GlobeTrip["photo"]> = {
  "2023-brasilia": { src: "/team/2023-brasilia-rookie-all-star.webp", alt: "A equipe na arquibancada em Brasília depois do Rookie All Star" },
  "2023-houston": { src: "/team/2023-houston-equipe-bandeira.webp", alt: "A equipe com a bandeira do Brasil em Houston" },
  "2023-rio": { src: "/team/2023-rio-engineering-award.webp", alt: "O troféu do Engineering Award com a quadra do Rio ao fundo", position: "50% 35%" },
  "2024-brasilia": { src: "/team/2024-brasilia-box-equipe.webp", alt: "Integrantes no box da Regional de Brasília, na frente do mural da raposa" },
  "2024-cuiaba": { src: "/team/2024-cuiaba-alianca-finalista.webp", alt: "A aliança finalista reunida em Cuiabá", position: "50% 70%" },
  "2025-brasilia": { src: "/museu/25-bsb-arquibancada.webp", alt: "A equipe na arquibancada da regional de Brasília", position: "50% 72%" },
  "2025-sao-paulo": { src: "/team/2025-sp-equipe-painel.webp", alt: "A equipe com a faixa da Nine Tails em São Paulo", position: "50% 100%" },
  "2026-sao-paulo": { src: "/team/2026-festival-sesi-painel.webp", alt: "A equipe no Festival SESI de Educação, em São Paulo", position: "50% 60%" },
  "2026-osasco": { src: "/team/2026-osasco-equipe-robo.webp", alt: "A equipe com o Pharaoh no box da Regional de Osasco", position: "50% 75%" },
};
/** Até essa distância em linha reta, a ida é desenhada pela estrada. */
const ROAD_KM = 400;
const stops: GlobeTrip[] = trips.flatMap((t) => {
  const c = competitions.find((x) => x.key === t.key);
  if (!c) return [];
  const km = distanceKm(home, t);
  const result = c.event.awards?.length ? c.event.awards.filter((a) => !a.startsWith("Wildcard")).join(", ") : c.event.result;
  return [{ key: c.key, date: c.event.dates, city: t.city, event: t.event, result, lat: t.lat, lon: t.lon, km, road: km < ROAD_KM, roundTrip: roundTripKm(t), photo: photos[c.key] }];
});

/** As viagens da equipe: primeiro no globo, depois num painel de aeroporto. */
export default function BoardingPage() {
  const done = trips.filter((t) => t.code !== "???");
  const totalKm = done.reduce((acc, t) => acc + roundTripKm(t), 0);
  const cities = new Set(done.map((t) => t.city)).size;
  const earthLaps = totalKm / 40075;

  return (
    <>
      <Container className="pt-12 sm:pt-16">
        <nav aria-label="Trilha" className="mb-6 flex gap-2 text-sm text-muted">
          <Link href="/archive" className="hover:text-fg">
            Mais
          </Link>
          <span aria-hidden>/</span>
          <span>Viagens</span>
        </nav>
        <p className="kicker">Viagens de competição</p>
        <h1 className="heading mt-3 text-5xl sm:text-7xl">Por onde a raposa passou</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          Toda competição começa em Resende, numa estrada ou num aeroporto. Role para fazer as {stops.length} viagens com a gente.
        </p>
        <p className="mt-4 max-w-2xl border-l-4 border-brand pl-4">
          <strong>Aqui só entram as competições oficiais da FIRST e os off-seasons.</strong> As outras viagens da equipe, como eventos e competições não oficiais, ficam fora
          do mapa e dos quilômetros.
        </p>
      </Container>

      <TripGlobe trips={stops} home={home} totalKm={totalKm} />

      <Container className="pb-14 sm:pb-20">
        <h2 id="painel" className="heading scroll-mt-24 text-4xl">
          Painel de embarque
        </h2>

        {/* Painel */}
        <div className="mt-6 overflow-x-auto rounded-lg border border-white/10 bg-black text-white shadow-[inset_0_0_60px_rgba(0,0,0,0.9)]">
          <table className="w-full min-w-[760px] font-mono text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-[0.7rem] uppercase tracking-[0.2em] text-[#b558c7]">
                <th className="px-4 py-3 font-normal">Data</th>
                <th className="px-4 py-3 font-normal">Destino</th>
                <th className="px-4 py-3 font-normal">Evento</th>
                <th className="px-4 py-3 text-right font-normal">Ida e volta</th>
                <th className="px-4 py-3 font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {trips.map((t, i) => (
                <tr key={`${t.date}-${t.code}-${i}`} className="border-b border-white/5 last:border-0">
                  <td className="px-4 py-3 text-white/60">
                    <FlapText text={t.date} delay={i * 90} />
                  </td>
                  <td className="px-4 py-3">
                    <span className="mr-3 inline-block rounded bg-white/10 px-1.5 py-0.5 text-[#f6d36b]">
                      <FlapText text={t.code} delay={i * 90} />
                    </span>
                    <span className="uppercase text-white">{t.city}</span>
                  </td>
                  <td className="px-4 py-3 uppercase text-white/75">{t.event}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-white/75">
                    {t.code === "???" ? "—" : `${roundTripKm(t).toLocaleString("pt-BR")} km`}
                  </td>
                  <td className="px-4 py-3">
                    <FlapText
                      text={t.status}
                      delay={300 + i * 90}
                      className={t.highlight ? "font-bold text-[#b558c7]" : t.code === "???" ? "animate-pulse text-[#f6d36b]" : "text-white/60"}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">Distâncias em linha reta a partir de Resende, ida e volta. Na estrada é sempre mais.</p>

        {/* Totais */}
        <dl className="mt-12 grid gap-6 sm:grid-cols-3">
          <div className="border-t border-line pt-4">
            <dt className="text-sm text-muted">Quilômetros viajados</dt>
            <dd className="heading mt-1 text-5xl">{totalKm.toLocaleString("pt-BR")}</dd>
          </div>
          <div className="border-t border-line pt-4">
            <dt className="text-sm text-muted">De uma volta ao mundo</dt>
            <dd className="heading mt-1 text-5xl">{Math.round(earthLaps * 100)}%</dd>
          </div>
          <div className="border-t border-line pt-4">
            <dt className="text-sm text-muted">Cidades de competição</dt>
            <dd className="heading mt-1 text-5xl">{cities}</dd>
          </div>
        </dl>
      </Container>
    </>
  );
}
