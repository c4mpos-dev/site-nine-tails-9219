/**
 * Gera public/models/globe.json, o mapa do globo das viagens (/travel).
 * Fonte: Natural Earth (domínio público), pelo pacote world-atlas. Rode com: node scripts/build-globe.mjs
 * A América do Sul usa o contorno detalhado (1:50m); o resto do mundo, o simples (1:110m).
 * Cada anel é uma lista [lon, lat, lon, lat, ...] em centésimos de grau.
 */
import fs from "node:fs";
import { feature, merge, mesh } from "topojson-client";

const read = (n) => JSON.parse(fs.readFileSync(`node_modules/world-atlas/countries-${n}.json`, "utf8"));
const [fine, rough] = [read("50m"), read("110m")];
const SOUTH = ["Brazil", "Argentina", "Uruguay", "Paraguay", "Bolivia", "Peru", "Chile", "Ecuador", "Colombia", "Venezuela", "Guyana", "Suriname", "France"];
const all = (w) => w.objects.countries.geometries;
const name = (g) => g.properties.name;

/** Quem cruza a linha de data (180°) segue contando, para o contorno não atravessar o mapa. */
const unwrap = (ring) => {
  let turn = 0;
  const out = ring.map(([x, y], i) => {
    if (i && x - ring[i - 1][0] > 180) turn -= 360;
    if (i && x - ring[i - 1][0] < -180) turn += 360;
    return [x + turn, y];
  });
  // A Antártida dá a volta no polo: fecha por baixo
  if (Math.abs(turn) === 360) out.push([out.at(-1)[0], -90], [out[0][0], -90], out[0]);
  return out;
};
const flat = (raw) => {
  const out = [];
  for (const [x, y] of unwrap(raw)) {
    const p = [Math.round(x * 100), Math.round(y * 100)];
    if (out.length < 2 || p[0] !== out.at(-2) || p[1] !== out.at(-1)) out.push(...p);
  }
  return out;
};
const polygons = (geo) => (geo.type === "Polygon" ? [geo.coordinates] : geo.coordinates).map((p) => p.map(flat).filter((r) => r.length >= 8)).filter((p) => p.length);
const inSouth = ([[x0, y0]]) => x0 > -82 * 100 && x0 < -34 * 100 && y0 < 13 * 100;

const south = SOUTH.filter((n) => n !== "Brazil");
const data = {
  brazil: polygons(feature(fine, all(fine).find((g) => name(g) === "Brazil")).geometry),
  // A Guiana Francesa vem junto com a França: fica só o pedaço que está na América do Sul
  south: polygons(merge(fine, all(fine).filter((g) => south.includes(name(g))))).filter((p) => inSouth([[p[0][0], p[0][1]]])),
  world: polygons(merge(rough, all(rough).filter((g) => name(g) === "France" || !SOUTH.includes(name(g))))),
  borders: mesh(fine, fine.objects.countries, (a, b) => a !== b && SOUTH.includes(name(a)) && SOUTH.includes(name(b))).coordinates.map(flat),
};
fs.writeFileSync("public/models/globe.json", JSON.stringify(data));
console.log(Object.entries(data).map(([k, v]) => `${k}: ${v.length}`).join(", "), `${Math.round(fs.statSync("public/models/globe.json").size / 1024)} KB`);
