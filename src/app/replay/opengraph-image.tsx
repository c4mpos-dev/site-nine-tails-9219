// Thumb da prévia de link desta página (desenhada no build por src/lib/og.tsx)
import { OG, ogCard } from "@/lib/og";

export const alt = "The Answer em partida no Off-Season de 2023";
export const size = OG;
export const contentType = "image/jpeg";

export default function Image() {
  return ogCard({ kicker: "Partidas", title: "Reviva a partida", lead: "As 122 partidas da Nine Tails na quadra em 3D de cada ano.", photo: { src: "/team/2023-the-answer-partida.webp", position: "50% 50%" } });
}
