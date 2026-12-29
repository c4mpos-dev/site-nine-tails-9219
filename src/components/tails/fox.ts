import * as THREE from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * A raposa do emblema em 3D: chapas de aço rebitadas, com roxo nas orelhas, na máscara e nas pontas.
 * Cada cauda é uma corrente de placas. As dos anos vividos estão prontas, na do próximo ano falta a
 * ponta e as que ainda vêm são só o contorno.
 */
export type TailState = "done" | "building" | "future";
export type FoxScene = { select: (i: number) => void; dispose: () => void };

const STEEL = 0xc9d6dc;
const PALE = 0xeef4f6;
const PURPLE = 0xb01fcc;
const DEEP = 0x4a0061;
const INK = 0x1d0a24;
type P = [number, number, number];

const paint = (g0: THREE.BufferGeometry, color: number) => {
  const g = g0.index ? g0.toNonIndexed() : g0;
  g.deleteAttribute("uv");
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(data, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(data, 3));
  return g;
};
const mirror = (ps: P[]): P[] => ps.map(([x, y, z]) => [-x, y, z]);

/** Junta placas convexas (cada uma pelos cantos), com os vincos marcados em preto. */
class Plates {
  private solid: THREE.BufferGeometry[] = [];
  private ink: THREE.BufferGeometry[] = [];
  hull(points: P[], color: number, line = true) {
    const g = new ConvexGeometry(points.map((p) => new THREE.Vector3(...p)));
    if (line) this.ink.push(new THREE.EdgesGeometry(g, 14));
    this.solid.push(paint(g, color));
  }
  /** Dos dois lados do corpo. */
  pair(points: P[], color: number, line = true) {
    this.hull(points, color, line);
    this.hull(mirror(points), color, line);
  }
  /** Na linha do meio: basta dar os pontos de um lado. */
  mid(points: P[], color: number, line = true) {
    this.hull([...points, ...mirror(points)], color, line);
  }
  rivet([x, y, z]: P, r = 0.017) {
    for (const s of x ? [1, -1] : [1]) this.solid.push(paint(new THREE.IcosahedronGeometry(r, 1).translate(s * x, y, z), 0x7d8a92));
  }
  build(metal: THREE.Material, line: THREE.Material) {
    const o = new THREE.Group();
    const m = new THREE.Mesh(mergeGeometries(this.solid), metal);
    m.castShadow = m.receiveShadow = true;
    o.add(m, new THREE.LineSegments(mergeGeometries(this.ink), line));
    return o;
  }
}

function body(metal: THREE.Material, line: THREE.Material, glow: THREE.Material) {
  const k = new Plates();
  // Tronco sentado, em duas placas: costas e barriga
  k.mid([[0.3, 1.52, -0.12], [0.42, 1.18, -0.3], [0.5, 0.62, -0.62], [0.4, 0.14, -0.74], [0.42, 0.14, -0.1], [0.4, 0.95, 0.14], [0.16, 1.6, -0.2], [0.14, 0.7, -0.86]], STEEL);
  k.mid([[0.34, 1.42, 0.16], [0.4, 1.12, 0.2], [0.27, 0.62, 0.3], [0.12, 0.66, 0.42], [0.14, 1.42, 0.38], [0.3, 1.0, -0.1]], STEEL);
  // Peito: três placas em V, uma por cima da outra
  k.mid([[0.27, 1.12, 0.26], [0.17, 1.1, 0.43], [0.02, 0.66, 0.49], [0.02, 0.72, 0.38]], PALE);
  k.mid([[0.31, 1.32, 0.24], [0.2, 1.3, 0.46], [0.02, 0.88, 0.57], [0.02, 0.96, 0.42]], PALE);
  k.mid([[0.33, 1.56, 0.12], [0.22, 1.54, 0.42], [0.02, 1.12, 0.62], [0.02, 1.24, 0.46]], PALE);
  // Ombros, patas da frente e de trás
  k.pair([[0.28, 1.34, 0.18], [0.46, 1.14, 0.12], [0.47, 0.82, 0.16], [0.3, 0.74, 0.36], [0.2, 0.98, 0.38], [0.4, 0.9, -0.08]], STEEL);
  k.pair([[0.2, 0.9, 0.36], [0.42, 0.88, 0.32], [0.42, 0.86, 0.12], [0.24, 0.86, 0.14], [0.18, 0.42, 0.4], [0.34, 0.42, 0.4], [0.35, 0.42, 0.22], [0.19, 0.42, 0.22]], STEEL);
  k.pair([[0.18, 0.44, 0.42], [0.35, 0.44, 0.42], [0.36, 0.44, 0.2], [0.17, 0.44, 0.2], [0.17, 0.08, 0.44], [0.35, 0.08, 0.44], [0.35, 0.08, 0.24], [0.17, 0.08, 0.24]], DEEP);
  k.pair([[0.15, 0, 0.26], [0.37, 0, 0.26], [0.38, 0, 0.6], [0.32, 0, 0.7], [0.2, 0, 0.7], [0.14, 0, 0.6], [0.17, 0.15, 0.34], [0.35, 0.15, 0.34], [0.33, 0.1, 0.62], [0.19, 0.1, 0.62]], DEEP);
  k.pair([[0.36, 0.86, -0.3], [0.56, 0.72, -0.14], [0.68, 0.44, -0.06], [0.64, 0.12, -0.02], [0.52, 0.06, 0.12], [0.36, 0.3, 0.16], [0.36, 0.72, 0.04], [0.66, 0.4, -0.5], [0.58, 0.08, -0.62], [0.4, 0.5, -0.74]], STEEL);
  k.pair([[0.42, 0, -0.1], [0.66, 0, -0.1], [0.67, 0, 0.3], [0.6, 0, 0.4], [0.48, 0, 0.4], [0.42, 0, 0.3], [0.45, 0.17, 0], [0.64, 0.17, 0], [0.61, 0.1, 0.3], [0.47, 0.1, 0.3]], DEEP);
  for (const p of [[0.42, 1.12, 0.21], [0.45, 0.88, 0.2], [0.33, 0.8, 0.375], [0.31, 0.5, 0.405], [0.63, 0.52, 0.0], [0.62, 0.22, 0.03], [0.5, 0.7, 0.03], [0.21, 1.48, 0.43], [0.18, 1.24, 0.47]] as P[]) k.rivet(p);
  const o = k.build(metal, line);

  // Pescoço e cabeça, num grupo próprio, porque ela olha em volta
  const h = new Plates();
  h.mid([[0.24, -0.62, -0.18], [0.3, -0.5, 0.05], [0.16, -0.5, 0.24], [0.3, -0.05, -0.2], [0.24, -0.12, 0.12], [0.14, 0.1, -0.38], [0.18, -0.62, -0.34]], STEEL);
  // Crânio
  h.mid([[0.12, 0.42, 0.08], [0.32, 0.32, -0.02], [0.44, 0.08, -0.02], [0.36, -0.14, 0.04], [0.16, -0.24, 0.16], [0.12, 0.34, -0.34], [0.32, 0.04, -0.34], [0.2, -0.16, -0.3], [0.13, 0.22, 0.32], [0.24, 0.04, 0.32]], STEEL);
  // Testa e focinho
  h.mid([[0.05, 0.45, 0.1], [0.02, 0.45, 0.0], [0.11, 0.27, 0.32], [0.075, 0.13, 0.58], [0.02, 0.15, 0.6], [0.02, 0.3, 0.33]], PALE);
  h.mid([[0.21, 0.08, 0.3], [0.2, -0.13, 0.24], [0.1, 0.16, 0.42], [0.065, 0.06, 0.82], [0.085, -0.06, 0.8], [0.13, -0.11, 0.5]], STEEL);
  h.mid([[0.055, 0.075, 0.8], [0.062, 0.01, 0.84], [0.03, -0.035, 0.85], [0.03, 0.08, 0.87], [0.035, 0.02, 0.895]], INK, false);
  h.mid([[0.15, -0.14, 0.24], [0.13, -0.13, 0.46], [0.065, -0.085, 0.75], [0.05, -0.135, 0.72], [0.09, -0.23, 0.34], [0.12, -0.25, 0.2]], PALE);
  // Orelhas, com o lado de dentro roxo
  h.pair([[0.1, 0.38, 0.06], [0.37, 0.24, 0.02], [0.4, 0.86, -0.03], [0.28, 0.34, -0.2], [0.16, 0.36, -0.12]], STEEL);
  h.pair([[0.165, 0.43, 0.052], [0.335, 0.335, 0.03], [0.383, 0.76, 0.0], [0.25, 0.42, 0.075]], PURPLE);
  // Bochechas em pontas, como o pelo do emblema
  h.pair([[0.37, 0.14, 0.04], [0.26, 0.0, 0.24], [0.62, -0.02, -0.14], [0.36, -0.06, -0.12]], PALE);
  h.pair([[0.34, 0.02, 0.1], [0.22, -0.11, 0.24], [0.56, -0.2, -0.08], [0.32, -0.15, -0.1]], STEEL);
  h.pair([[0.27, -0.09, 0.14], [0.15, -0.2, 0.22], [0.42, -0.34, 0.0], [0.22, -0.24, -0.08]], PALE);
  // Máscara roxa em volta dos olhos
  h.pair([[0.1, 0.17, 0.42], [0.105, 0.23, 0.36], [0.35, 0.29, 0.06], [0.47, 0.32, -0.04], [0.4, 0.12, 0.05], [0.25, 0.05, 0.325], [0.16, 0.07, 0.43], [0.2, 0.15, 0.25]], PURPLE);
  h.pair([[0.215, -0.005, 0.34], [0.2, -0.045, 0.37], [0.4, -0.02, 0.09], [0.38, 0.035, 0.08], [0.25, 0, 0.2]], PURPLE);
  for (const p of [[0.2, -0.06, 0.4], [0.155, 0.0, 0.53], [0.1, 0.36, 0.2], [0.29, 0.4, 0.03]] as P[]) h.rivet(p, 0.013);
  const head = h.build(metal, line);
  const eyes = mergeGeometries(
    [1, -1].map((s) => new ConvexGeometry(([[0.172, 0.13, 0.388], [0.3, 0.215, 0.185], [0.285, 0.13, 0.26], [0.2, 0.105, 0.385], [0.22, 0.13, 0.25]] as P[]).map(([x, y, z]) => new THREE.Vector3(s * x, y, z)))).map((g) => paint(g, 0xffffff)),
  );
  head.add(new THREE.Mesh(eyes, glow));
  head.position.set(0, 1.98, 0.14);
  o.add(head);
  return { o, head };
}

// ───────────── Caudas ─────────────
/** Meia largura em cada junta; a última é a ponta. */
const GIRTH = [0.12, 0.2, 0.28, 0.335, 0.35, 0.32, 0.23, 0];
const LINKS = [0.34, 0.36, 0.38, 0.4, 0.4, 0.42, 0.78];
const SIDES = 8;

/** Uma placa da cauda: começa um pouco por fora da anterior, como armadura. */
function plate(i: number) {
  const [a, b, len] = [GIRTH[i], GIRTH[i + 1], LINKS[i]];
  const tip = i === LINKS.length - 1;
  const rings: [number, number, number][] = tip
    ? [[0, a * 1.05, 0], [len * 0.3, a * 0.9, 0.01], [len * 0.62, a * 0.5, 0.07], [len, 0.004, 0.2]]
    : [[-0.02, a * 1.02, 0], [len * 0.5, (a + b) / 2 + 0.02, 0], [len + 0.03, b * 1.1, 0]];
  const pos: number[] = [];
  const at = ([y, r, bend]: [number, number, number], s: number): P => {
    const t = ((s + 0.5) / SIDES) * Math.PI * 2;
    return [Math.cos(t) * r + bend, y, Math.sin(t) * r * 0.62];
  };
  for (let j = 0; j < rings.length - 1; j++) {
    for (let s = 0; s < SIDES; s++) {
      const [p, q, u, w] = [at(rings[j], s), at(rings[j], s + 1), at(rings[j + 1], s + 1), at(rings[j + 1], s)];
      for (const v of [p, w, u, p, u, q]) pos.push(...v);
    }
  }
  const cap = rings[rings.length - 1];
  if (!tip) for (let s = 0; s < SIDES; s++) pos.push(...[0, cap[0], 0], ...at(cap, s + 1), ...at(cap, s));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

type Tail = { root: THREE.Group; joints: THREE.Group[]; tip: THREE.Object3D; mats: THREE.MeshStandardMaterial[]; fan: number };

export async function createFox(
  host: HTMLElement,
  { tails, buttons, still, onPick, onLost }: { tails: TailState[]; buttons: HTMLElement[]; still: boolean; onPick: (i: number) => void; onLost: () => void },
): Promise<FoxScene> {
  const fine = window.matchMedia("(pointer: fine)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, fine ? 2 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.addEventListener("webglcontextlost", onLost);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.75;
  const sun = new THREE.DirectionalLight(0xfff6ee, 2.6);
  sun.position.set(-3.5, 6, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4.5, bottom: -2, near: 1, far: 18 });
  const rim = new THREE.DirectionalLight(0xf0b4ff, 1.6);
  rim.position.set(4, 3, -5);
  scene.add(sun, rim);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 60);

  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.36, flatShading: true, side: THREE.DoubleSide });
  const line = new THREE.LineBasicMaterial({ color: INK });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const fox = new THREE.Group();
  scene.add(fox);
  const { o, head } = body(metal, line, glow);
  fox.add(o);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ color: 0x25002f, opacity: 0.45 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const ghostLine = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
  const plates = LINKS.map((_, i) => plate(i));
  const inks = plates.map((g) => new THREE.EdgesGeometry(g, 12));
  const all: Tail[] = tails.map((state, i) => {
    const fan = i - (tails.length - 1) / 2;
    const root = new THREE.Group();
    root.position.set(fan * 0.035, 0.42, -0.66 - Math.abs(fan % 2) * 0.16 - Math.abs(fan) * 0.02);
    const mats: THREE.MeshStandardMaterial[] = [];
    const joints: THREE.Group[] = [];
    let parent: THREE.Object3D = root;
    LINKS.forEach((len, j) => {
      const joint = new THREE.Group();
      if (j) joint.position.y = LINKS[j - 1];
      parent.add(joint);
      parent = joint;
      joints.push(joint);
      const last = j === LINKS.length - 1;
      const built = state === "done" || (state === "building" && j < LINKS.length - 1);
      if (built) {
        const m = new THREE.MeshStandardMaterial({ color: last ? PURPLE : j === LINKS.length - 2 ? PALE : STEEL, metalness: 0.45, roughness: 0.36, flatShading: true, emissive: PURPLE, emissiveIntensity: 0 });
        mats.push(m);
        const mesh = new THREE.Mesh(plates[j], m);
        mesh.castShadow = mesh.receiveShadow = true;
        joint.add(mesh);
        if (!last) {
          const w = (GIRTH[j] + GIRTH[j + 1]) / 2;
          const studs = new THREE.Mesh(mergeGeometries([-0.45, 0.45].map((x) => new THREE.IcosahedronGeometry(0.02, 1).translate(x * w, len * 0.72, w * 0.6))), new THREE.MeshStandardMaterial({ color: 0x7d8a92, metalness: 0.6, roughness: 0.4 }));
          joint.add(studs);
        }
      }
      // A ponta das que faltam também aponta para fora, então o lado da curva acompanha o leque
      joint.add(new THREE.LineSegments(inks[j], built ? line : ghostLine));
      if (last) joint.scale.x = fan < 0 ? -1 : 1;
    });
    const tip = new THREE.Object3D();
    tip.position.y = LINKS[LINKS.length - 1] * 1.22;
    joints[joints.length - 1].add(tip);
    fox.add(root);
    return { root, joints, tip, mats, fan };
  });

  let picked = 0;
  const lift = tails.map(() => 0);
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const size = { w: 1, h: 1 };
  const p = new THREE.Vector3();
  let born = still ? 9 : 0;

  const pose = (time: number) => {
    all.forEach(({ root, joints, fan, mats }, i) => {
      const spread = THREE.MathUtils.degToRad(fan * 17.5);
      const wave = still ? 0 : Math.sin(time * 0.9 + i * 0.85);
      const show = Math.min(1, Math.max(0, born * 1.25 - 0.25 - Math.abs(fan) * 0.12));
      const open = 1 - (1 - show) ** 3;
      root.rotation.set(-0.5 + 0.1 * Math.abs(fan % 2), 0, -spread * (0.42 + 0.3 * open));
      joints.forEach((q, j) => {
        const ease = open * (0.6 + 0.4 * lift[i]);
        q.rotation.z = (-spread * 0.105 * open) - (fan ? Math.sign(fan) : 0) * (j > 3 ? 0.055 : -0.012) + wave * 0.012 * (j + 1) * 0.6;
        q.rotation.x = (j < 3 ? 0.15 : 0.035) + 0.02 * ease + (still ? 0 : Math.sin(time * 0.7 + i + j * 0.5) * 0.008);
      });
      root.scale.setScalar((0.4 + 0.76 * open) * (1 + 0.07 * lift[i]));
      mats.forEach((m, j) => (m.emissiveIntensity = lift[i] * (j === LINKS.length - 1 ? 0.55 : 0.12)));
    });
    head.rotation.set(0.06 + mouse.y * 0.07, -0.34 + mouse.x * 0.28 + (still ? 0 : Math.sin(time * 0.5) * 0.03), 0);
    o.scale.y = 1 + (still ? 0 : Math.sin(time * 1.4) * 0.004);
    fox.rotation.y = -0.12 + mouse.x * 0.1;
  };

  const layOut = (w: number, h: number) => {
    const wide = w >= 1024;
    const [fx, fw, fh] = wide ? [0.695, 0.58, 0.84] : [0.5, 0.96, 0.94];
    camera.aspect = w / h;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(4.75 / 2 / tan / fh, (wide ? 7.5 : 8.1) / 2 / tan / (fw * camera.aspect));
    camera.position.set(0, 2.45, d);
    camera.lookAt(0, 2.05, 0);
    camera.setViewOffset(w, h, (0.5 - fx) * w, wide ? -h * 0.03 : 0, w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
  const draw = (time: number) => {
    pose(time);
    renderer.render(scene, camera);
    all.forEach(({ tip }, i) => {
      tip.getWorldPosition(p).project(camera);
      buttons[i].style.transform = `translate(${((p.x + 1) / 2) * size.w}px, ${((1 - p.y) / 2) * size.h}px)`;
    });
  };

  let raf = 0;
  let last = 0;
  let clock = 0;
  const step = (dt: number) => {
    clock += dt;
    born = Math.min(9, born + dt * 0.75);
    const k = still ? 1 : 1 - Math.exp(-dt * 7);
    lift.forEach((v, i) => (lift[i] = v + ((i === picked ? 1 : 0) - v) * k));
    mouse.x += (mouse.tx - mouse.x) * k;
    mouse.y += (mouse.ty - mouse.y) * k;
  };
  const loop = (time: number) => {
    step(Math.min(0.05, (time - last) / 1000));
    last = time;
    draw(clock);
    raf = requestAnimationFrame(loop);
  };
  await renderer.compileAsync(scene, camera);
  const ro = new ResizeObserver(() => {
    const { width: w, height: h } = host.getBoundingClientRect();
    if (!w || !h) return;
    Object.assign(size, { w, h });
    renderer.setSize(w, h, false);
    layOut(w, h);
    draw(clock);
  });
  ro.observe(host);
  // Só se mexe enquanto está na tela
  const seen = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (!e.isIntersecting || still) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  });
  seen.observe(host);

  // Clicar em qualquer parte da cauda também escolhe
  const ray = new THREE.Raycaster();
  const hit = (e: PointerEvent | MouseEvent) => {
    const r = host.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const found = ray.intersectObjects([o, ...all.map((t) => t.root)], true).find((x) => x.object instanceof THREE.Mesh);
    return all.findIndex((t) => {
      for (let q: THREE.Object3D | null = found?.object ?? null; q; q = q.parent) if (q === t.root) return true;
      return false;
    });
  };
  const onClick = (e: MouseEvent) => {
    const i = hit(e);
    if (i >= 0) onPick(i);
  };
  const onMove = (e: PointerEvent) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
    if (host.contains(e.target as globalThis.Node)) host.style.cursor = hit(e) >= 0 ? "pointer" : "";
  };
  host.addEventListener("click", onClick);
  if (fine && !still) window.addEventListener("pointermove", onMove, { passive: true });

  return {
    select: (i) => {
      picked = i;
      if (still) {
        step(0);
        draw(clock);
      }
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      seen.disconnect();
      host.removeEventListener("click", onClick);
      window.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      scene.traverse((q) => {
        if (q instanceof THREE.Mesh || q instanceof THREE.LineSegments) q.geometry.dispose();
      });
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
