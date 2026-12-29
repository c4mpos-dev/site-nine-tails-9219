import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { clamp01, ease, mix, span } from "@/components/seasons/field/arena";

/**
 * O globo das viagens. `u` conta as viagens: a parte inteira é a viagem, a fração é o trajeto
 * (a câmera se ajusta, o veículo sai de Resende, chega). Passado o fim, o globo aparece inteiro.
 */
export type Stop = { lat: number; lon: number; km: number; road: boolean };
export type GlobeScene = { setTarget: (u: number, jump?: boolean) => void; dispose: () => void };

const R = 100;
const KM = R / 6371;
const FOV = 28;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const COLOR = { sea: 0x9e19b8, land: 0xe9cdf0, brazil: 0xfffbff, line: 0xb558c7, route: 0x4a0061 };

const onGlobe = (lon: number, lat: number, r = R) => {
  const [a, b] = [THREE.MathUtils.degToRad(lon), THREE.MathUtils.degToRad(lat)];
  return new THREE.Vector3(Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)).multiplyScalar(r);
};

/** Preenche um polígono de longitude e latitude e o encurva sobre o globo. */
function landmass(polygons: number[][][], r: number) {
  const pos: number[] = [];
  const LIMIT = 4;
  type P = [number, number];
  const put = (p: P) => pos.push(...onGlobe(p[0], p[1], r).toArray());
  const cut = (a: P, b: P, c: P) => {
    // Divide a aresta mais longa até caber na curva; vizinhos dividem no mesmo ponto
    const e: [number, P, P, P][] = [
      [Math.hypot(a[0] - b[0], a[1] - b[1]), a, b, c],
      [Math.hypot(b[0] - c[0], b[1] - c[1]), b, c, a],
      [Math.hypot(c[0] - a[0], c[1] - a[1]), c, a, b],
    ];
    const [len, p, q, o] = e.reduce((x, y) => (y[0] > x[0] ? y : x));
    if (len <= LIMIT) return [a, b, c].forEach(put);
    const m: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    cut(p, m, o);
    cut(m, q, o);
  };
  for (const rings of polygons) {
    const pts = rings.map((ring) => {
      const out: THREE.Vector2[] = [];
      for (let i = 0; i < ring.length - 2; i += 2) out.push(new THREE.Vector2(ring[i] / 100, ring[i + 1] / 100));
      return out;
    });
    const flat = pts.flat();
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts[0], pts.slice(1))) {
      const t = [flat[i], flat[j], flat[k]].map((p): P => [p.x, p.y]);
      const turn = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]);
      if (turn > 0) cut(t[0], t[1], t[2]);
      else cut(t[0], t[2], t[1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((x) => x / r), 3));
  return g;
}

function lines(rings: number[][], r: number) {
  const pos: number[] = [];
  for (const ring of rings) for (let i = 0; i < ring.length - 2; i += 2) pos.push(...onGlobe(ring[i] / 100, ring[i + 1] / 100, r).toArray(), ...onGlobe(ring[i + 2] / 100, ring[i + 3] / 100, r).toArray());
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/** Junta peças coloridas numa malha só. Tudo aponta para +z, com o céu em +y. */
function model(parts: [THREE.BufferGeometry, number][]) {
  const geos = parts.map(([g0, color]) => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.deleteAttribute("uv");
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const data = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(data, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(data, 3));
    return g;
  });
  return new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }));
}

const WHITE = 0xffffff;
const PURPLE = 0x9e19b8;
const DEEP = 0x4a0061;
const GLASS = 0x241129;
function plane() {
  const wing = (pts: [number, number][], h: number) =>
    new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))), { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, h / 2, 0);
  const both = (pts: [number, number][], h: number, y: number): [THREE.BufferGeometry, number][] =>
    [1, -1].map((s) => [wing(s > 0 ? pts : pts.map(([x, z]): [number, number] => [-x, z]).reverse(), h).translate(0, y, 0), 0xb558c7]);
  const hull = new THREE.LatheGeometry(
    [[0, -1], [0.035, -0.97], [0.08, -0.75], [0.115, -0.45], [0.125, -0.1], [0.125, 0.55], [0.11, 0.76], [0.075, 0.9], [0.035, 0.975], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)),
    20,
  ).rotateX(Math.PI / 2);
  const fin = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.98, 0.06], [-0.62, 0.06], [-0.9, 0.46], [-1.06, 0.46]].map(([z, y]) => new THREE.Vector2(z, y))), { depth: 0.03, bevelEnabled: false })
    .rotateY(-Math.PI / 2)
    .translate(0.015, 0, 0);
  const m = model([
    [hull, DEEP],
    ...both([[0.08, 0.32], [0.95, -0.3], [0.95, -0.44], [0.08, -0.12]], 0.03, -0.03),
    ...both([[0.03, -0.72], [0.36, -0.94], [0.36, -1.03], [0.03, -0.92]], 0.022, 0.06),
    [fin, WHITE],
    ...[-1, 1].map((s): [THREE.BufferGeometry, number] => [new THREE.CylinderGeometry(0.055, 0.045, 0.26, 14).rotateX(Math.PI / 2).translate(s * 0.36, -0.1, 0.12), DEEP]),
    [new THREE.BoxGeometry(0.13, 0.035, 0.05).translate(0, 0.07, 0.86), WHITE],
    ...[-1, 1].map((s): [THREE.BufferGeometry, number] => [new THREE.BoxGeometry(0.012, 0.025, 1.0).translate(s * 0.121, 0.03, 0.12), WHITE]),
  ]);
  return m;
}
function bus() {
  const wheel = (x: number, z: number): [THREE.BufferGeometry, number] => [new THREE.CylinderGeometry(0.11, 0.11, 0.07, 18).rotateZ(Math.PI / 2).translate(x, 0.11, z), GLASS];
  return model([
    [new RoundedBoxGeometry(0.5, 0.52, 1.6, 3, 0.07).translate(0, 0.38, 0), PURPLE],
    [new RoundedBoxGeometry(0.512, 0.15, 1.612, 2, 0.05).translate(0, 0.2, 0), WHITE],
    ...[-1, 1].flatMap((s) => Array.from({ length: 5 }, (_, i): [THREE.BufferGeometry, number] => [new THREE.BoxGeometry(0.012, 0.17, 0.23).translate(s * 0.25, 0.46, -0.58 + i * 0.27), GLASS])),
    [new THREE.BoxGeometry(0.42, 0.24, 0.012).translate(0, 0.44, 0.8), GLASS],
    [new THREE.BoxGeometry(0.36, 0.14, 0.012).translate(0, 0.48, -0.8), GLASS],
    wheel(0.23, 0.5), wheel(-0.23, 0.5), wheel(0.23, -0.5), wheel(-0.23, -0.5),
  ]);
}

export async function createGlobe(
  host: HTMLElement,
  { home, stops, labels, still, onLost }: { home: { lat: number; lon: number }; stops: Stop[]; labels: HTMLElement[]; still: boolean; onLost: () => void },
): Promise<GlobeScene> {
  const res = await fetch("/models/globe.json");
  if (!res.ok) throw new Error("mapa ausente");
  const map: { brazil: number[][][]; south: number[][][]; world: number[][][]; borders: number[][] } = await res.json();
  const fine = window.matchMedia("(pointer: fine)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, fine ? 2 : 1.75));
  renderer.domElement.addEventListener("webglcontextlost", onLost);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 900);
  const sky = new THREE.HemisphereLight(0xffffff, 0xd9a8e6, 2.1);
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  scene.add(sky, sun, sun.target);

  const paint = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 1 });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.9985, 180, 120), paint(COLOR.sea)));
  scene.add(new THREE.Mesh(landmass(map.world, R), paint(COLOR.land)));
  scene.add(new THREE.Mesh(landmass(map.south, R), paint(COLOR.land)));
  scene.add(new THREE.Mesh(landmass(map.brazil, R * 1.0004), paint(COLOR.brazil)));
  scene.add(new THREE.LineSegments(lines([...map.borders, ...map.brazil.flat()], R * 1.0007), new THREE.LineBasicMaterial({ color: COLOR.line })));

  // ───────────── Rotas ─────────────
  const base = onGlobe(home.lon, home.lat, 1);
  const TOP = Math.max(...stops.map((s) => s.km));
  const routes = stops.map((s) => {
    const end = onGlobe(s.lon, s.lat, 1);
    const angle = base.angleTo(end);
    const height = s.road ? 0.0012 * R : s.km * KM * 0.2;
    const at = (t: number, out = new THREE.Vector3()) => {
      const k = Math.sin(angle);
      out.copy(base).multiplyScalar(Math.sin((1 - t) * angle) / k).addScaledVector(end, Math.sin(t * angle) / k);
      return out.multiplyScalar(R * 1.0012 + height * 4 * t * (1 - t));
    };
    // Quanto cabe na tela nessa viagem, em unidades da cena
    const extent = Math.max(330 * KM, s.km * KM * 1.25);
    const n = 96;
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => at(i / n)));
    // A espessura é decidida a cada quadro, para a linha ter a mesma largura em qualquer zoom
    const width = { value: 0 };
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, n, 1e-3, 8),
      new THREE.ShaderMaterial({
        uniforms: { width, color: { value: new THREE.Color(COLOR.route) } },
        vertexShader: "uniform float width; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * width, 1.0); }",
        fragmentShader: "uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.0);\n#include <colorspace_fragment>\n}",
      }),
    );
    tube.frustumCulled = false;
    tube.geometry.setDrawRange(0, 0);
    scene.add(tube);
    const mid = base.clone().add(end).normalize();
    const far = clamp01((s.km - 900) / (TOP - 900));
    return { at, end, extent, tube, width, mid, total: tube.geometry.index!.count, tilt: mix(36, 4, far) };
  });

  // Alfinetes: um por cidade, com a base em Resende maior
  const pinGeo = mergeGeometries([new THREE.CylinderGeometry(0.05, 0.05, 1, 10).translate(0, 0.5, 0), new THREE.SphereGeometry(0.2, 20, 14).translate(0, 1.1, 0)]);
  const pin = (dir: THREE.Vector3, color: number) => {
    const m = new THREE.Mesh(pinGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    m.position.copy(dir).multiplyScalar(R);
    scene.add(m);
    return m;
  };
  const homePin = pin(base, COLOR.route);
  const pins = routes.map((r) => pin(r.end, PURPLE));

  const [jet, coach] = [plane(), bus()];
  const shade = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), new THREE.MeshBasicMaterial({ color: COLOR.route, transparent: true, opacity: 0.22, depthWrite: false }));
  scene.add(jet, coach, shade);

  // ───────────── Câmera ─────────────
  const N = stops.length;
  const frame = { fx: 0.5, fy: 0.5, w: 0.6, h: 0.7, aspect: 1 };
  const size = { w: 1, h: 1 };
  const NORTH = new THREE.Vector3(0, 1, 0);
  type View = { mid: THREE.Vector3; extent: number; tilt: number };
  const whole: View = { mid: onGlobe(-62, -2, 1), extent: 214, tilt: 0 };
  const centre = new THREE.Vector3();
  const east = new THREE.Vector3();
  const north = new THREE.Vector3();
  const look = (a: View, b: View, k: number, mx: number, my: number) => {
    centre.copy(a.mid).lerp(b.mid, k).normalize();
    // Ao trocar de lugar, a câmera sobe um pouco no meio do caminho
    const hop = 1 + Math.sin(Math.PI * k) * Math.min(0.6, a.mid.angleTo(b.mid) * 3);
    const extent = Math.exp(mix(Math.log(a.extent), Math.log(b.extent), k)) * hop;
    const tilt = THREE.MathUtils.degToRad(mix(a.tilt, b.tilt, k) + my * 3);
    const d = extent / 2 / TAN / Math.min(frame.h, frame.w * frame.aspect);
    east.crossVectors(NORTH, centre).normalize();
    north.crossVectors(centre, east);
    camera.up.copy(north);
    camera.position.copy(centre).multiplyScalar(R);
    camera.position.addScaledVector(centre, Math.cos(tilt) * d).addScaledVector(north, -Math.sin(tilt) * d).addScaledVector(east, mx * d * 0.06);
    camera.near = d * 0.02;
    camera.far = d + R * 2.2;
    camera.lookAt(centre.x * R, centre.y * R, centre.z * R);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    sun.target.position.copy(centre).multiplyScalar(R);
    sun.position.copy(sun.target.position).addScaledVector(centre, d).addScaledVector(east, -d * 0.7).addScaledVector(north, d * 0.5);
    return extent;
  };

  const p = new THREE.Vector3();
  const tag = (el: HTMLElement, at: THREE.Vector3, show: boolean) => {
    p.copy(at).project(camera);
    el.style.opacity = show ? "1" : "0";
    el.style.transform = `translate(${((p.x + 1) / 2) * size.w}px, ${((1 - p.y) / 2) * size.h}px)`;
  };
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const [a, b, x3, up3] = [0, 0, 0, 0].map(() => new THREE.Vector3());
  const basis = new THREE.Matrix4();

  const draw = (u: number) => {
    const i = Math.max(0, Math.min(N - 1, Math.floor(u)));
    const l = u - i;
    const over = u > N ? ease(span(u, N, N + 0.7)) : 0;
    const from = i ? routes[i - 1] : whole;
    const extent = over ? look(routes[N - 1], whole, over, mouse.x, mouse.y) : look(from, routes[i], ease(span(l, i ? 0 : -0.6, i ? 0.24 : 0.12)), mouse.x, mouse.y);

    const trip = ease(span(l, 0.22, 0.62));
    routes.forEach((r, k) => {
      const done = k < i ? 1 : k > i ? 0 : trip;
      r.tube.geometry.setDrawRange(0, Math.floor((r.total * done) / 48) * 48);
      r.width.value = extent * (k === i || over ? 0.0032 : 0.0018);
      const size = extent * 0.05 * (k === i || over ? 1 : 0.6) * (k < i ? 1 : k > i ? 0 : ease(span(l, 0.58, 0.66)));
      pins[k].visible = size > 0;
      pins[k].scale.setScalar(Math.max(1e-4, size));
    });
    homePin.scale.setScalar(extent * 0.055);

    const r = routes[i];
    const { road } = stops[i];
    jet.visible = coach.visible = shade.visible = false;
    const grow = ease(span(l, 0.14, 0.24)) * (1 - ease(span(l, 0.6, 0.68))) * (over ? 0 : 1);
    if (grow > 0) {
      const v = road ? coach : jet;
      const t = Math.min(0.9995, trip);
      r.at(t, a);
      r.at(Math.min(1, t + 0.004), b);
      if (t > 0.99) b.copy(a).add(r.at(t, x3).sub(r.at(t - 0.004, up3)));
      up3.copy(a).normalize();
      const dir = b.sub(a).normalize();
      x3.crossVectors(up3, dir).normalize();
      up3.crossVectors(dir, x3);
      v.quaternion.setFromRotationMatrix(basis.makeBasis(x3, up3, dir));
      v.position.copy(a);
      v.scale.setScalar(extent * (road ? 0.075 : 0.068) * grow);
      v.visible = true;
      if (!road) {
        shade.visible = true;
        shade.position.copy(a).normalize();
        shade.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), shade.position);
        shade.position.multiplyScalar(R * 1.0009);
        shade.scale.setScalar(extent * 0.05 * grow);
      }
    }
    renderer.render(scene, camera);

    tag(labels[0], p.copy(base).multiplyScalar(R + extent * 0.075).clone(), !still || over > 0.5 || u > 0);
    routes.forEach((q, k) => tag(labels[k + 1], p.copy(q.end).multiplyScalar(R + extent * 0.07).clone(), k === i && l > 0.6 && !over));
  };

  let target = -0.6;
  let now = target;
  let raf = 0;
  let last = 0;
  // Só desenha quando algo mudou: parado, não gasta bateria
  const loop = (time: number) => {
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    const chase = 1 - Math.exp(-dt * 6);
    now += (target - now) * chase;
    mouse.x += (mouse.tx - mouse.x) * chase;
    mouse.y += (mouse.ty - mouse.y) * chase;
    const rest = Math.abs(target - now) < 0.0006 && Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) < 0.002;
    if (rest) now = target;
    draw(now);
    raf = rest ? 0 : requestAnimationFrame(loop);
  };
  const wake = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  await renderer.compileAsync(scene, camera);

  const ro = new ResizeObserver(() => {
    const { width: w, height: h } = host.getBoundingClientRect();
    if (!w || !h) return;
    Object.assign(size, { w, h });
    renderer.setSize(w, h, false);
    const wide = w >= 1024;
    Object.assign(frame, { fx: wide && !still ? 0.67 : 0.5, fy: still ? 0.5 : wide ? 0.54 : 0.34, w: wide && !still ? 0.6 : 0.92, h: still ? 0.86 : wide ? 0.8 : 0.44, aspect: w / h });
    camera.aspect = w / h;
    camera.setViewOffset(w, h, (0.5 - frame.fx) * w, (0.5 - frame.fy) * h, w, h);
    draw(now);
  });
  ro.observe(host);
  const onMove = (e: PointerEvent) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
    const r = host.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight) wake();
  };
  if (fine && !still) window.addEventListener("pointermove", onMove, { passive: true });

  return {
    setTarget: (u, jump) => {
      target = u;
      if (jump) {
        now = u;
        draw(now);
      } else wake();
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) o.geometry.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
