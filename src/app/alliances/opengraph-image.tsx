// Thumb da prévia de link desta página (desenhada no build por src/lib/og.tsx)
import { OG, ogCard } from "@/lib/og";

export const alt = "A aliança finalista reunida em Cuiabá";
export const size = OG;
export const contentType = "image/jpeg";

export default function Image() {
  return ogCard({ kicker: "Rede de alianças", title: "Quem já jogou com a gente", lead: "Todas as equipes que dividiram a quadra com a raposa.", photo: { src: "/team/2024-cuiaba-alianca-finalista.webp", position: "50% 70%" } });
}
