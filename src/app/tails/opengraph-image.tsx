// Thumb da prévia de link desta página (desenhada no build por src/lib/og.tsx)
import { OG, ogCard } from "@/lib/og";

export const alt = "A equipe com a bandeira do Brasil em Houston";
export const size = OG;
export const contentType = "image/jpeg";

export default function Image() {
  return ogCard({ kicker: "A raposa", title: "As nove caudas", lead: "Uma cauda para cada temporada da equipe.", photo: { src: "/team/2023-houston-equipe-bandeira.webp", position: "50% 50%" } });
}
