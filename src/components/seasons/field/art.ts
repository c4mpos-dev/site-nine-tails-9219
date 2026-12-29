import * as THREE from "three";

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error(`imagem ausente: ${src}`));
    i.src = src;
  });

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function fit(c: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const k = Math.min(w / img.width, h / img.height);
  c.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k);
}

const text = (s: string, w: number, h: number, size: number, family = '"Arial Black", Impact, sans-serif') =>
  paint(w, h, (c) => {
    c.fillStyle = "#fff";
    c.font = `900 ${size}px ${family}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(s, w / 2, h / 2 + size * 0.04);
  });

/** O número da equipe no bumper. */
export const teamNumber = (n: number) => text(String(n), 512, 160, String(n).length > 4 ? 128 : 150);

/** As artes que aparecem nas quadras: logos dos jogos, marcadores e números. */
export async function loadArt(): Promise<Record<string, THREE.Texture>> {
  const [charged, crescendo, reef, rebuilt, emblem] = await Promise.all([
    ...["charged-up", "crescendo", "reefscape", "rebuilt"].map((n) => load(`/seasons/logos/${n}-mark.png`)),
    load("/brand/emblem.webp"),
  ]);

  const art: Record<string, THREE.Texture> = {
    // Marcador quadrado no estilo dos AprilTags da quadra
    tag: paint(160, 160, (c) => {
      c.fillStyle = "#fff";
      c.fillRect(0, 0, 160, 160);
      c.fillStyle = "#111";
      c.fillRect(20, 20, 120, 120);
      c.fillStyle = "#fff";
      ["011010", "110001", "001110", "101011", "010010", "110110"].forEach((row, y) =>
        [...row].forEach((b, x) => b === "1" && c.fillRect(35 + x * 15, 35 + y * 15, 15, 15)),
      );
    }),
    charged: paint(1024, 480, (c) => fit(c, charged, 0, 0, 1024, 480)),
    crescendoSign: paint(512, 256, (c) => {
      c.fillStyle = "#0b1210";
      c.fillRect(0, 0, 512, 256);
      fit(c, crescendo, 40, 30, 432, 196);
    }),
    // Frente do subwoofer: a palavra em preto e o botão de volume
    volume: paint(512, 512, (c) => {
      fit(c, crescendo, 146, 20, 220, 110);
      c.globalCompositeOperation = "source-in";
      c.fillStyle = "#16171a";
      c.fillRect(0, 0, 512, 512);
      c.globalCompositeOperation = "source-over";
      c.translate(256, 335);
      c.strokeStyle = "#8d9096";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, 0, 118, Math.PI * 0.8, Math.PI * 2.2);
      c.stroke();
      c.fillStyle = "#1b1c1f";
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (0.8 + 0.14 * i);
        c.beginPath();
        c.arc(Math.cos(a) * 142, Math.sin(a) * 142, 6, 0, 7);
        c.fill();
      }
      c.beginPath();
      c.arc(0, 0, 82, 0, 7);
      c.fill();
      c.fillStyle = "#c9ccd2";
      c.beginPath();
      c.arc(0, 0, 58, 0, 7);
      c.fill();
    }),
    reef: paint(512, 128, (c) => {
      c.fillStyle = "#9fdcec";
      c.fillRect(0, 0, 512, 128);
      const [w, h] = [reef.width, reef.height];
      c.drawImage(reef, w * 0.085, h * 0.12, w * 0.83, h * 0.155, 36, 22, 440, 84);
    }),
    rebuilt: paint(512, 512, (c) => {
      c.fillStyle = "#4a8b9d";
      c.fillRect(0, 0, 512, 512);
      c.strokeStyle = "#16343d";
      c.lineWidth = 8;
      c.setLineDash([26, 12]);
      c.strokeRect(22, 22, 468, 468);
      fit(c, rebuilt, 60, 50, 392, 412);
    }),
    number: teamNumber(9219),
    // Placa do Garuttinho: triângulo preto com os cantos roxos, o nome e o emblema em cima
    garuttinho: paint(640, 480, (c) => {
      const tri = (g: number) => {
        c.beginPath();
        c.moveTo(320, 108 + g * 1.4);
        c.lineTo(626 - g * 1.6, 468 - g);
        c.lineTo(14 + g * 1.6, 468 - g);
        c.closePath();
      };
      c.fillStyle = "#fff";
      tri(0);
      c.fill();
      c.fillStyle = "#0d0b10";
      tri(8);
      c.fill();
      c.save();
      tri(8);
      c.clip();
      c.fillStyle = "#8b3fb5";
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(320 + s * 320, 480);
        c.lineTo(320 + s * 150, 480);
        c.lineTo(320 + s * 260, 350);
        c.closePath();
        c.fill();
      }
      c.restore();
      c.fillStyle = "#c48ae0";
      c.font = '900 50px "Arial Black", Impact, sans-serif';
      c.textAlign = "center";
      c.fillText("GARUTTINHO", 320, 420, 400);
      fit(c, emblem, 235, 0, 170, 160);
    }),
    pharaoh: paint(512, 256, (c) => {
      c.font = 'italic 900 92px "Arial Black", Impact, sans-serif';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.strokeStyle = "#caa04a";
      c.lineWidth = 9;
      c.strokeText("PHARAOH", 256, 128, 480);
      c.fillStyle = "#fff";
      c.fillText("PHARAOH", 256, 128, 480);
    }),
  };
  // Os anos no carpete usam a mesma letra dos títulos do site
  const title = document.querySelector(".heading");
  const family = title ? getComputedStyle(title).fontFamily : undefined;
  for (const y of [2023, 2024, 2025, 2026, 2027]) art[y] = text(String(y), 512, 200, 190, family);
  return art;
}

/** Carpete cinza com um grão bem leve. */
export function carpetTexture() {
  const t = paint(256, 256, (c) => {
    c.fillStyle = "#808080";
    c.fillRect(0, 0, 256, 256);
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9000; i++) {
      const g = 90 + Math.floor(rnd() * 80);
      c.fillStyle = `rgb(${g},${g},${g})`;
      c.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(20, 11);
  return t;
}
