/**
 * Fotos da própria equipe (vindas do Drive "Arquivos Nine Tails").
 * Para adicionar: converta para .webp, salve em /public/team e inclua aqui.
 */
/** `r` é largura ÷ altura: as galerias usam isso para mostrar a foto inteira, sem cortar ninguém. */
export type TeamPhoto = { src: string; caption: string; r: number; position?: string };

export const teamPhotos: Record<string, TeamPhoto[]> = {
  "2023-charged-up": [
    { src: "/team/2023-houston-tank-tails-box.webp", caption: "Ajuste no Tank Tails, no box do Mundial de Houston.", r: 1.499, position: "50% 40%" },
    { src: "/team/2023-houston-estrategia.webp", caption: "Conversa de estratégia na beira da quadra, no Mundial de Houston.", r: 1.499 },
    { src: "/team/2023-houston-tank-tails.webp", caption: "Tank Tails em campo no Mundial de Houston.", r: 0.75, position: "50% 60%" },
    { src: "/team/2023-the-answer-construcao.webp", caption: "Montagem do The Answer na oficina.", r: 0.75, position: "50% 65%" },
    { src: "/team/2023-houston-abraco.webp", caption: "A comemoração do prêmio, em Houston.", r: 1.499 },
    { src: "/team/2023-the-answer-ajustes.webp", caption: "Mão na massa: ajustes na transmissão do The Answer.", r: 1.333, position: "50% 40%" },
    { src: "/team/2023-brasilia-arena-box.webp", caption: "Na arena da Regional Brasil, em Brasília: a campanha que valeu a vaga para o Mundial.", r: 1.333 },
  ],
  "2024-crescendo": [
    { src: "/team/2024-brasilia-entrando-quadra.webp", caption: "Entrando em quadra com o Garuttinho, na Regional de Brasília.", r: 1.5, position: "50% 8%" },
    { src: "/team/2024-brasilia-box-equipe.webp", caption: "No box da Regional de Brasília, na frente do mural da raposa.", r: 1.5 },
    { src: "/team/2024-predator.webp", caption: "Predator em quadra, com a bandeira da raposa.", r: 0.563, position: "50% 46%" },
    { src: "/team/2024-brasilia-garuttinho-notes.webp", caption: "Garuttinho em campo, com uma note dentro e duas na frente.", r: 1.5 },
    { src: "/team/2024-cuiaba-ajuste-predator.webp", caption: "Ajuste no Predator antes da partida, em Cuiabá.", r: 1.5 },
    { src: "/team/2024-brasilia-box-conversa.webp", caption: "Reunião rápida no box, com os recados de quem passou por lá no mural.", r: 1.5 },
    { src: "/team/2024-cuiaba-trofeu-maos.webp", caption: "O troféu da aliança finalista do Off-Season do Mato Grosso.", r: 1.5 },
    { src: "/team/2024-cuiaba-predator-speaker.webp", caption: "Predator na frente do speaker, com os parceiros de aliança 9994 e 7033.", r: 1.5 },
    { src: "/team/2024-brasilia-explicando.webp", caption: "Contando o projeto para quem visita o box, em Brasília.", r: 1.5 },
    { src: "/team/2024-cuiaba-alianca-finalista.webp", caption: "A aliança finalista do Off-Season do Mato Grosso, com a 7033 e a 9994.", r: 1.333 },
  ],
  "2025-reefscape": [
    { src: "/team/2025-sp-arquibancada.webp", caption: "A equipe na arquibancada da Regional de São Paulo.", r: 1.333, position: "50% 70%" },
    { src: "/team/2025-brasilia-arak-alianca.webp", caption: "Arak em campo na Regional de Brasília.", r: 1.559 },
    { src: "/team/2025-sp-arak-quadra.webp", caption: "Arak na quadra da Regional de São Paulo.", r: 0.75 },
    { src: "/team/2025-sp-torcida.webp", caption: "A torcida da raposa na Regional de São Paulo.", r: 1.778 },
    { src: "/team/2025-sp-estacao-coral.webp", caption: "Na estação de coral, de olho na quadra, na Regional de São Paulo.", r: 0.75, position: "50% 48%" },
    { src: "/team/2025-sp-troca-camisas.webp", caption: "Troca de camisas com a Under Control, na Regional de São Paulo.", r: 0.962, position: "50% 20%" },
    { src: "/team/2025-sp-encontro.webp", caption: "Encontro com gente de outras equipes, em São Paulo.", r: 1.333 },
    { src: "/team/2025-brasilia-arak-campo.webp", caption: "Arak em campo na Regional de Brasília.", r: 0.563, position: "50% 60%" },
  ],
  "2026-rebuilt": [
    { src: "/team/2026-sp-equipe-robo.webp", caption: "A drive team com o robô na arena da Regional de São Paulo.", r: 1.333, position: "50% 45%" },
    { src: "/team/2026-osasco-equipe-robo.webp", caption: "A equipe com o Pharaoh no box da Regional de Osasco.", r: 1.333 },
    { src: "/team/2026-sp-robo-quadra.webp", caption: "Em quadra, entre as bolas de fuel.", r: 0.75, position: "50% 62%" },
    { src: "/team/2026-sp-piloto.webp", caption: "No controle, com a bandeira do Brasil na manga.", r: 0.75, position: "50% 40%" },
    { src: "/team/2026-oficina-intake.webp", caption: "O intake de rodas verdes ganhando forma na oficina.", r: 0.75 },
    { src: "/team/2026-osasco-equipes-rio.webp", caption: "As equipes do Rio juntas na Regional de Osasco.", r: 1.333 },
    { src: "/team/2026-sp-entrada-quadra.webp", caption: "Levando o robô para a quadra.", r: 0.75, position: "50% 62%" },
    { src: "/team/2026-oficina-chassi.webp", caption: "A base com os quatro módulos de tração e bumpers improvisados para os testes.", r: 0.75 },
    { src: "/team/2026-sp-mascote.webp", caption: "Encontro com o mascote no Festival SESI de Educação.", r: 0.75, position: "50% 55%" },
    { src: "/team/2026-oficina-prototipo.webp", caption: "Testando o mecanismo num modelo de MDF em tamanho real.", r: 0.75, position: "50% 60%" },
    { src: "/team/2026-sp-robo-arena.webp", caption: "O robô ao lado do campo, pronto para a próxima partida.", r: 0.75, position: "50% 60%" },
  ],
};

/** Mosaico "Por dentro da equipe", na home. */
export const backstage: TeamPhoto[] = [
  { src: "/team/2024-brasilia-box-equipe.webp", caption: "No box da Regional de Brasília, na frente do mural da raposa.", r: 1.5 },
  { src: "/team/2026-sp-piloto.webp", caption: "No controle, com a bandeira do Brasil na manga.", r: 0.75 },
  { src: "/team/2025-sp-torcida.webp", caption: "A torcida da raposa na Regional de São Paulo.", r: 1.778 },
  { src: "/team/2023-the-answer-ajustes.webp", caption: "Mão na massa: ajustes na transmissão do The Answer, na oficina.", r: 1.333 },
  { src: "/team/2024-cuiaba-ajuste-predator.webp", caption: "Ajuste no Predator antes da partida, em Cuiabá.", r: 1.5 },
  { src: "/team/2025-sp-arak-quadra.webp", caption: "Arak na quadra da Regional de São Paulo.", r: 0.75 },
  { src: "/team/2023-houston-estrategia.webp", caption: "Conversa de estratégia na beira da quadra, no Mundial de Houston.", r: 1.499 },
  { src: "/team/2024-brasilia-entrando-quadra.webp", caption: "Entrando em quadra com o Garuttinho, em Brasília.", r: 1.5 },
  { src: "/team/2025-sp-arquibancada.webp", caption: "A equipe na arquibancada da Regional de São Paulo.", r: 1.333 },
];

export const seasonTeamCover = (slug: string): TeamPhoto | undefined => teamPhotos[slug]?.[0];

/** Topo da home: a equipe, uma foto por temporada (em ordem). */
export type HeroPhoto = { year: string; game: string; src: string; alt: string; caption: string; position?: string };
export const heroTeamPhotos: HeroPhoto[] = [
  {
    year: "2023",
    game: "Charged Up",
    src: "/team/2023-houston-equipe-bandeira.webp",
    alt: "A equipe Nine Tails em Houston com a placa do Rookie Inspiration Award e a bandeira do Brasil",
    caption: "Em Houston, com o Rookie Inspiration Award e a bandeira do Brasil.",
    position: "50% 62%",
  },
  {
    year: "2024",
    game: "Crescendo",
    src: "/team/2024-equipe.webp",
    alt: "Equipe Nine Tails reunida na comemoração do Off-Season do Mato Grosso",
    caption: "Comemorando a final do Off-Season do Mato Grosso.",
    position: "50% 45%",
  },
  {
    year: "2025",
    game: "Reefscape",
    src: "/team/2025-sp-equipe-painel.webp",
    alt: "Equipe Nine Tails com as bandeiras da equipe e da Firjan na Regional de São Paulo",
    caption: "Regional de São Paulo, com as bandeiras da equipe e da Firjan.",
    position: "50% 100%",
  },
  {
    year: "2026",
    game: "REBUILT",
    src: "/team/2026-festival-sesi-painel.webp",
    alt: "Equipe Nine Tails com as bandeiras da equipe, da Firjan e do Rio de Janeiro no Festival SESI de Educação",
    caption: "No Festival SESI de Educação, com as bandeiras da equipe, da Firjan e do Rio.",
    position: "50% 55%",
  },
];
