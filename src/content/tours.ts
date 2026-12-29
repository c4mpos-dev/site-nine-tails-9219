/** Uma foto e o tamanho dela em pixels. */
export type TourPhoto = { src: string; w: number; h: number; alt: string };
/** Uma parada: em que ponto da foto a câmera mira (0 a 1), o quanto aproxima e a etiqueta na peça. */
export type TourStop = {
  title: string;
  text: string;
  /** Posição em `photos`. Sem foto, a parada é da cena 3D. */
  photo?: number;
  at?: [x: number, y: number];
  zoom?: number;
  pin?: { at: [x: number, y: number]; label: string };
  /** Quanto de rolagem ela pede, em relação às outras. */
  weight?: number;
};
export type Tour = { photos: TourPhoto[]; stops: TourStop[] };

/** Passeio pelo robô, peça por peça, com foto real. Entra no topo da página dele. */
export const tours: Record<string, Tour> = {
  "the-answer": {
    photos: [
      { src: "/team/robo-the-answer.webp", w: 2000, h: 1500, alt: "The Answer com um cone na garra, na quadra do Off-Season do Rio" },
      { src: "/team/2023-the-answer-ajustes.webp", w: 2560, h: 1920, alt: "Corrente, coroa e fiação do The Answer durante um ajuste na oficina" },
      { src: "/museu/23-answer-base.webp", w: 1200, h: 1600, alt: "Base do The Answer vista de cima, ainda sem o braço" },
      { src: "/team/2023-the-answer-partida-3.webp", w: 2560, h: 1440, alt: "Atrás do vidro, o jogador humano levanta um macarrão verde e vermelho enquanto o The Answer pega um cone" },
    ],
    stops: [
      { title: "The Answer", text: "", photo: 0, at: [0.47, 0.5], zoom: 1 },
      {
        title: "A garra",
        text: "Rodinhas verdes puxam a peça para dentro e seguram firme. Serve para cone e para cubo.",
        photo: 0, at: [0.45, 0.12], zoom: 2.1, pin: { at: [0.42, 0.1], label: "Rodinhas" },
      },
      {
        title: "Um braço de 180 graus",
        text: "Ele passa por cima do robô: pega a peça na frente e entrega atrás. Na hora de pontuar, ninguém perdia tempo dando a volta.",
        photo: 0, at: [0.47, 0.38], zoom: 1.45, pin: { at: [0.475, 0.36], label: "Braço" },
      },
      {
        title: "Quem faz a força",
        text: "Uma coroa grande e corrente giram o braço inteiro, com a peça na ponta.",
        photo: 1, at: [0.76, 0.3], zoom: 1.25, pin: { at: [0.855, 0.27], label: "Corrente" },
      },
      {
        title: "A base",
        text: "Os motores ficam no meio, e correias levam a força até as rodas das pontas. Entre a primeira peça e o Off-Season foi menos de um mês.",
        photo: 2, at: [0.5, 0.52], zoom: 1.05, pin: { at: [0.315, 0.505], label: "Motores" },
      },
      {
        title: "O macarrão",
        text: "De longe não dava para saber se a garra tinha encaixado. Então o nosso jogador humano levou um macarrão de piscina, metade vermelho e metade verde.",
        photo: 3, at: [0.38, 0.36], zoom: 1.35, pin: { at: [0.287, 0.022], label: "Macarrão" },
      },
      { title: "Verde: encaixou", text: "Enquanto o vermelho está para cima, o robô espera. Garra no lugar, o macarrão vira e ele sai com o cubo.", weight: 1.5 },
      { title: "De ré", text: "Sem virar, ele cruza a quadra de ré. No caminho, o braço passa por cima.", weight: 1.5 },
      { title: "No alto", text: "O cubo fica na prateleira mais alta. No fim da partida, ainda dá tempo de subir na charge station.", weight: 1.6 },
    ],
  },
};
