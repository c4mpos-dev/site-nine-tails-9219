/**
 * Endereço público do site, usado nos links das prévias (WhatsApp, Instagram, Google).
 * NEXT_PUBLIC_SITE_URL manda; senão, o domínio de produção que a Vercel informa no build
 * (quando o ninetails9219.com.br passar para a Vercel, ele vira esse domínio sozinho).
 */
const vercelProd = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? (vercelProd ? `https://${vercelProd}` : "https://site-nine-tails-9219.vercel.app");

export const site = {
  name: "Nine Tails",
  number: "9219",
  fullName: "Nine Tails #9219",
  url: siteUrl.replace(/\/$/, ""),
  tagline: "Evolução constante desde 2022.",
  description:
    "Equipe de FIRST Robotics Competition da Escola Firjan SENAI SESI Resende (RJ). Rookie All Star e Rookie Inspiration no Mundial de Houston em 2023, levando STEAM para milhares de crianças da rede pública.",
  /** A descrição de busca e de prévia de link: cabe nos ~160 caracteres que o Google mostra. */
  summary:
    "Equipe de robótica FRC da Escola Firjan SENAI SESI Resende (RJ). Rookie Inspiration no Mundial de Houston e 6.222 crianças levadas à robótica.",
  founded: "2022-11-02",
  rookieYear: 2023,
  school: "Escola Firjan SENAI SESI Resende",
  city: "Resende",
  state: "Rio de Janeiro",
  country: "Brasil",
  email: "ninetails9219@gmail.com",
  socials: {
    instagram: "https://www.instagram.com/ninetails9219/",
    youtube: "https://www.youtube.com/@ninetails9219",
    tiktok: "https://www.tiktok.com/@ninetailsfrc",
    linkedin: "https://www.linkedin.com/in/nine-tails-undefined-959280261",
  },
  links: {
    tba: "https://www.thebluealliance.com/team/9219",
    first: "https://www.firstinspires.org/",
  },
} as const;

export const nav = [
  { href: "/seasons", label: "Temporadas" },
  { href: "/robots", label: "Robôs" },
  { href: "/awards", label: "Conquistas" },
  { href: "/impact", label: "Impacto" },
  { href: "/team", label: "Equipe" },
] as const;

/** Páginas extras, abertas no menu "Mais" (e listadas em /arquivo). */
export const navMore = [
  { href: "/tails", label: "As nove caudas", note: "A raposa em 3D, uma cauda por temporada" },
  { href: "/museum", label: "Museu da Raposa", note: "O acervo da equipe, sala por sala" },
  { href: "/alumni", label: "Alumni", note: "Quem passou pela raposa e onde está hoje" },
  { href: "/records", label: "Recordes", note: "As 122 partidas em números" },
  { href: "/replay", label: "Reviva a partida", note: "Qualquer partida nossa na quadra em 3D" },
  { href: "/alliances", label: "Rede de alianças", note: "Todas as equipes que jogaram com a gente" },
  { href: "/pioneers", label: "Os pioneiros", note: "O diário da primeira temporada" },
  { href: "/travel", label: "Viagens", note: "Competições oficiais e off-seasons no globo" },
  { href: "/glossary", label: "Glossário", note: "O vocabulário da FRC explicado" },
] as const;

/** Números de destaque — fonte: portfólio "all book tails" (fev/2024) + TBA. */
export const stats = [
  { value: 25000, suffix: "+", label: "pessoas impactadas", detail: "diretamente por ações STEAM" },
  { value: 6222, suffix: "", label: "crianças no Nine Learns", detail: "em 5 escolas públicas de Resende" },
  { value: 55, suffix: "", label: "equipes em 16 países", detail: "receberam o projeto Nine Learns" },
  { value: 2.6, suffix: "mi", label: "pessoas alcançadas", detail: "pelas nossas redes e ações", decimals: 1 },
] as const;
