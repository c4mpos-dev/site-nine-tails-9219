import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * A cena da montagem do Tank Tails. Tudo depende de um número só, `u`, que vem da rolagem:
 * 0 = peças no chão, 1 a 6 = uma etapa de montagem cada, 7 a 9 = o robô joga.
 * Rolar para trás desmonta. Nada anda sozinho.
 */
export const LAST = 9;
const PLAY = 7;
const MODEL = "/models/tank-tails.glb";
const FOV = 30;
/** Altura visível a 1 m da câmera. */
const VIEW = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2));

/** Em que etapa cada peça entra. A primeira regra que casa vale. */
const STAGES: [RegExp, number][] = [
  [/^(frame_|bellypan)/, 1],
  [/^(wheel_[RL](back|mid|front)$|drive_(motor|belt|gearbox))/, 2],
  [/^(battery|pdh|roborio|motor_controller|air_tank|compressor|solenoid|air_line_(tank|manifold|loop))/, 3],
  [/^(tower_|winch_(?!rope)|arm_pivot_shaft|status_light|air_line_(tower|arch))/, 4],
  [/^(arm_(stage\d_|pivot_plate|rope|extension|spool)|air_line_claw|claw_(axle|body|cylinder|finger_[RL]$))/, 5],
  [/^(bumper_ring|number_)/, 6],
  [/^game_piece_cone$/, PLAY],
];
/** Detalhes que andam colados em outra peça. */
const RIDES: Record<string, string> = {
  battery_label: "battery",
  pdh_board: "pdh",
  motor_controller_board_L: "motor_controller_L",
  motor_controller_board_R: "motor_controller_R",
  status_light: "status_light_base",
};

type Key = { u: number; az: number; el: number; dist: number; x: number; y: number };
/** Câmera: giro e altura em graus, distância relativa ao robô inteiro, ponto de mira em metros. */
const CAMERA: Key[] = [
  { u: 0.45, az: 0, el: 89.5, dist: 0, x: 0, y: 0 },
  { u: 1.5, az: 24, el: 40, dist: 1.05, x: 0, y: 0.05 },
  { u: 2.5, az: 38, el: 24, dist: 0.82, x: 0, y: 0.1 },
  { u: 3.5, az: 62, el: 48, dist: 0.68, x: 0, y: 0.14 },
  { u: 4.5, az: 38, el: 20, dist: 1.02, x: 0, y: 0.5 },
  { u: 5.5, az: 14, el: 14, dist: 1.08, x: 0.15, y: 0.5 },
  { u: 6.5, az: 44, el: 18, dist: 1, x: 0.05, y: 0.45 },
  { u: 7.4, az: 20, el: 9, dist: 1.22, x: 0.4, y: 0.58 },
  { u: 9, az: 30, el: 11, dist: 1.22, x: 0.4, y: 0.6 },
];

/** A jogada, em segundos: braço (graus), extensão (m), garra (0 a 1) e quanto o robô já andou (0 a 1). */
const TRACKS = {
  arm: [[0, -8], [1.3, -8], [3, 50], [6.7, 50]],
  ext: [[0, 0], [1.3, 0], [3, 0.48], [6.7, 0.48]],
  grip: [[0, 0], [0.8, 0], [1.3, 1], [4.5, 1], [4.9, 0]],
  drive: [[0, 0], [3, 0], [4.5, 1], [5.2, 1], [6.7, 0]],
} satisfies Record<string, [number, number][]>;
const DROP = 4.6;
const DRIVE = 0.6;
const FINGER = { open: 0.116, closed: 0.066 };

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => x * x * (3 - 2 * x);
const span = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
function track(keys: [number, number][], t: number) {
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1] = keys[i + 1];
    if (t < t1) return v0 + (v1 - v0) * ease(clamp01((t - t0) / (t1 - t0)));
  }
  return keys[keys.length - 1][1];
}

/** Retângulo no chão, em metros: x para a direita, y para baixo na tela. */
type Rect = { x: number; y: number; w: number; h: number };

/** Encaixa os itens nos espaços livres: os compridos a partir do topo, os pequenos a partir da base. Devolve null se não couber. */
function pack(items: { w: number; h: number }[], area: Rect, blocked: Rect[]): Rect[] | null {
  let free: Rect[] = [area];
  const cut = (r: Rect) => {
    const next: Rect[] = [];
    for (const f of free) {
      if (r.x >= f.x + f.w || r.x + r.w <= f.x || r.y >= f.y + f.h || r.y + r.h <= f.y) {
        next.push(f);
        continue;
      }
      if (r.x > f.x) next.push({ ...f, w: r.x - f.x });
      if (r.x + r.w < f.x + f.w) next.push({ ...f, x: r.x + r.w, w: f.x + f.w - r.x - r.w });
      if (r.y > f.y) next.push({ ...f, h: r.y - f.y });
      if (r.y + r.h < f.y + f.h) next.push({ ...f, y: r.y + r.h, h: f.y + f.h - r.y - r.h });
    }
    const inside = (a: Rect, b: Rect) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
    free = next.filter((a, i) => !next.some((b, j) => i !== j && inside(a, b) && (!inside(b, a) || j < i)));
  };
  blocked.forEach(cut);
  const out: Rect[] = [];
  for (const it of items) {
    const low = it.h < 0.4;
    const spot = free
      .filter((f) => f.w >= it.w && f.h >= it.h)
      .sort((a, b) => (low ? b.y + b.h - a.y - a.h : a.y - b.y) || a.x - b.x)[0];
    if (!spot) return null;
    const placed = { x: spot.x, y: low ? spot.y + spot.h - it.h : spot.y, w: it.w, h: it.h };
    out.push(placed);
    cut(placed);
  }
  return out;
}

type Unit = {
  name: string;
  stage: number;
  /** Janela em `u` em que a peça sai do chão e chega ao lugar. */
  from: number;
  to: number;
  objs: { o: THREE.Object3D; parentInv: THREE.Matrix4; home: THREE.Matrix4 }[];
  center: THREE.Vector3;
  size: { w: number; h: number; up: number };
  flat: THREE.Quaternion;
  lay: THREE.Vector3;
  k: number;
};

export type AssemblyScene = { setTarget: (u: number) => void; dispose: () => void };

type Options = {
  /** Etiquetas em HTML que apontam para uma peça: data-part (nome no modelo) e data-stage. */
  labels: HTMLElement[];
  /** Quadro único, sem acompanhar a rolagem (reduzir movimento). */
  still?: boolean;
  onLost: () => void;
};

export async function createAssembly(host: HTMLElement, { labels, still, onLost }: Options): Promise<AssemblyScene> {
  const gltf = await new GLTFLoader().loadAsync(MODEL);
  const fine = window.matchMedia("(pointer: fine)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, fine ? 2 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.addEventListener("webglcontextlost", onLost);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  const sun = new THREE.DirectionalLight(0xfff4e8, 2.1);
  sun.position.set(-2.2, 5, 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(fine ? 2048 : 1024);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.01;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 12 });
  scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ color: 0x25002f, opacity: 0.42 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);

  const world = gltf.scene;
  scene.add(world);
  const get = (n: string) => {
    const o = world.getObjectByName(n);
    if (!o) throw new Error(`peça ausente no modelo: ${n}`);
    return o;
  };
  world.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  const robot = get("TankTails_9219");
  const arm = get("arm");
  const st2 = get("arm_stage2");
  const st3 = get("arm_stage3");
  const claw = get("claw");
  const cone = get("game_piece_cone");
  const rope = get("winch_rope");
  const anchor = get("arm_rope_anchor");
  const goal = ["scoring_pole", "scoring_pole_base"].map(get);
  const fingers = ["claw_finger_R", "claw_finger_L"].map(get);
  const wheels = ["Rback", "Rmid", "Rfront", "Lback", "Lmid", "Lfront"].map((n) => get(`wheel_${n}`));

  // A corda: uma ponta fixa na torre, a outra presa no braço
  world.updateMatrixWorld(true);
  const anchorAt = anchor.getWorldPosition(new THREE.Vector3());
  const ends = [-0.5, 0.5].map((y) => rope.localToWorld(new THREE.Vector3(0, y, 0)));
  ends.sort((a, b) => b.distanceTo(anchorAt) - a.distanceTo(anchorAt));
  const ropeTop = robot.worldToLocal(ends[0].clone());

  const base = { arm: arm.rotation.z, claw: claw.rotation.z, wheel: wheels.map((w) => w.rotation.z) };
  const wheelR = new THREE.Box3().setFromObject(wheels[0]).getSize(new THREE.Vector3()).y / 2;
  const pose = (t: number) => {
    const a = THREE.MathUtils.degToRad(track(TRACKS.arm, t));
    const ext = track(TRACKS.ext, t) / 2;
    const grip = track(TRACKS.grip, t);
    const x = -DRIVE * (1 - track(TRACKS.drive, t));
    arm.rotation.z = a;
    claw.rotation.z = base.claw - (a - base.arm); // a garra fica sempre nivelada
    st2.position.x = ext;
    st3.position.x = ext;
    fingers.forEach((f) => (f.position.z = Math.sign(f.position.z) * (FINGER.open + (FINGER.closed - FINGER.open) * grip)));
    robot.position.x = x;
    wheels.forEach((w, i) => (w.rotation.z = base.wheel[i] - (x + DRIVE) / wheelR));
  };

  // Robô montado e parado no centro da cena, com as rodas no chão
  pose(0);
  world.updateMatrixWorld(true);
  const robotBox = new THREE.Box3().setFromObject(get("chassis"));
  world.position.set(-(robotBox.min.x + robotBox.max.x) / 2, -robotBox.min.y, -(robotBox.min.z + robotBox.max.z) / 2);
  world.updateMatrixWorld(true);

  // Peças
  const units: Unit[] = [];
  const byName = new Map<string, Unit>();
  const piece = (o: THREE.Object3D) => ({
    o,
    parentInv: o.parent!.matrixWorld.clone().invert(),
    home: o.matrixWorld.clone(),
  });
  world.traverse((o) => {
    const stage = STAGES.find(([re]) => re.test(o.name))?.[1];
    if (!stage || RIDES[o.name]) return;
    for (let p = o.parent; p; p = p.parent) if (byName.has(p.name)) return; // já anda com o grupo

    // Caixa no eixo da própria peça, para deitar certinho mesmo as que ficam inclinadas no robô
    const inv = o.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    o.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      m.geometry.computeBoundingBox();
      box.union(m.geometry.boundingBox!.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld)));
    });
    const dim = box.getSize(new THREE.Vector3()).toArray();
    // Eixo mais fino para cima, o mais comprido na vertical da tela. Os números ficam legíveis de cima.
    const [thin, mid, long] = o.name.startsWith("number_") ? [2, 0, 1] : [0, 1, 2].sort((a, b) => dim[a] - dim[b]);
    const cols = [0, 1, 2].map(() => new THREE.Vector3());
    cols[mid].set(1, 0, 0);
    cols[long].set(0, 0, -1);
    cols[thin].set(0, 1, 0);
    const m = new THREE.Matrix4().makeBasis(cols[0], cols[1], cols[2]);
    if (m.determinant() < 0) {
      cols[thin].negate();
      m.makeBasis(cols[0], cols[1], cols[2]);
    }
    const homeQ = o.getWorldQuaternion(new THREE.Quaternion());
    const unit: Unit = {
      name: o.name,
      stage,
      from: 0,
      to: 0,
      objs: [piece(o)],
      center: box.getCenter(new THREE.Vector3()).applyMatrix4(o.matrixWorld),
      size: { w: dim[mid], h: dim[long], up: dim[thin] },
      flat: new THREE.Quaternion().setFromRotationMatrix(m).multiply(homeQ.invert()),
      lay: new THREE.Vector3(),
      k: -1,
    };
    units.push(unit);
    byName.set(o.name, unit);
  });
  for (const [rider, lead] of Object.entries(RIDES)) byName.get(lead)?.objs.push(piece(get(rider)));

  // Dentro da etapa, de baixo para cima, uma atrás da outra
  for (let s = 1; s <= PLAY; s++) {
    const group = units.filter((x) => x.stage === s).sort((a, b) => a.center.y - b.center.y || a.center.x - b.center.x);
    group.forEach((x, i) => {
      x.from = s + (s === PLAY ? 0 : 0.4 * (i / Math.max(1, group.length - 1)));
      x.to = x.from + 0.36;
    });
  }

  const frame = { fx: 0.5, fy: 0.5, robotDist: 5, layDist: 5 };

  /** Arruma as peças no chão no formato da tela, sem passar por baixo do texto. */
  const layOut = (w: number, h: number) => {
    const wide = w >= 1024;
    frame.fx = wide && !still ? 0.66 : 0.5;
    frame.fy = still ? 0.55 : wide ? 0.54 : 0.36;
    const gap = 0.05;
    const chassis = units.filter((x) => x.stage === 1).sort((a, b) => b.size.w - a.size.w);
    const loose = units.filter((x) => x.stage !== 1).sort((a, b) => b.size.h - a.size.h || b.size.w - a.size.w);
    const slab = { w: chassis.reduce((n, x) => n + x.size.w + gap, 0), h: Math.max(...chassis.map((x) => x.size.h)) + gap };
    const put = (x: Unit, cx: number, cz: number) => {
      x.lay.set(cx, x.size.up / 2 + 0.002, cz);
      x.k = -1;
    };

    for (let H = 1.5; H < 9; H *= 1.025) {
      const W = (H * w) / h;
      const at = (x: number, y: number, rw: number, rh: number): Rect => ({
        x: (x - frame.fx) * W, y: (y - frame.fy) * H, w: rw * W, h: rh * H,
      });
      const area = at(0.015, wide ? 0.1 : 0.09, 0.97, wide ? 0.88 : 0.54);
      const text = wide ? at(0, 0.4, 0.41, 0.6) : at(0, 0.62, 1, 0.38);
      const middle = { x: -slab.w / 2, y: -slab.h / 2, w: slab.w, h: slab.h };
      if (middle.x < area.x || middle.x + middle.w > area.x + area.w) continue;
      const spots = pack(loose.map((x) => ({ w: x.size.w + gap, h: x.size.h + gap })), area, [text, middle]);
      if (!spots) continue;
      spots.forEach((s, i) => put(loose[i], s.x + s.w / 2, s.y + s.h / 2));
      let x = middle.x;
      for (const c of chassis) {
        put(c, x + (c.size.w + gap) / 2, 0);
        x += c.size.w + gap;
      }
      frame.layDist = H / VIEW;
      break;
    }

    const room = wide ? { w: 0.62, h: 0.8 } : { w: 0.94, h: 0.52 };
    frame.robotDist = Math.max(1.75 / (VIEW * room.h), 1.75 / (VIEW * (w / h) * room.w));
    camera.aspect = w / h;
    camera.setViewOffset(w, h, (0.5 - frame.fx) * w, (0.5 - frame.fy) * h, w, h);
  };

  const q = new THREE.Quaternion();
  const I = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();
  const delta = new THREE.Matrix4();
  const back = new THREE.Matrix4();
  const place = (x: Unit, k: number) => {
    if (x.k === k) return;
    x.k = k;
    const e = ease(k);
    pos.lerpVectors(x.lay, x.center, e);
    // Sobe antes de encaixar, para não atravessar o que já está montado
    pos.y += Math.sin(Math.PI * e) * (0.22 + x.center.y * 0.25);
    q.slerpQuaternions(x.flat, I, ease(clamp01(k * 1.25)));
    delta.compose(pos, q, one).multiply(back.makeTranslation(-x.center.x, -x.center.y, -x.center.z));
    for (const { o, parentInv, home } of x.objs) {
      o.matrix.copy(parentInv).multiply(delta).multiply(home);
      o.matrix.decompose(o.position, o.quaternion, o.scale);
    }
  };

  // Onde o cone sai da garra e quanto ele cai até encaixar na haste
  const coneHome = { p: cone.position.clone(), q: cone.quaternion.clone() };
  pose(DROP);
  world.updateMatrixWorld(true);
  const dropAt = world.worldToLocal(cone.getWorldPosition(new THREE.Vector3()));
  const fall = Math.max(0, new THREE.Box3().setFromObject(cone).min.y - new THREE.Box3().setFromObject(goal[0]).max.y + 0.175);
  pose(0);
  world.updateMatrixWorld(true);

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const stretchRope = (amount: number) => {
    rope.visible = amount > 0.01;
    if (!rope.visible) return;
    robot.updateMatrixWorld(true);
    a.copy(ropeTop);
    b.copy(robot.worldToLocal(anchor.getWorldPosition(b)));
    b.lerpVectors(a, b, amount);
    rope.position.addVectors(a, b).multiplyScalar(0.5);
    rope.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
    rope.scale.y = a.distanceTo(b);
  };

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const eye = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const setCamera = (u: number) => {
    let i = 0;
    while (i < CAMERA.length - 2 && u > CAMERA[i + 1].u) i++;
    const c0 = CAMERA[i];
    const c1 = CAMERA[i + 1];
    const k = ease(span(u, c0.u, c1.u));
    const mix = (f: "az" | "el" | "x" | "y") => c0[f] + (c1[f] - c0[f]) * k;
    const dist = (c: Key) => (c.dist ? c.dist * frame.robotDist : frame.layDist);
    const free = clamp01(u - 0.6); // de cima, a arrumação fica reta; depois o mouse balança a câmera
    const az = THREE.MathUtils.degToRad(mix("az") + mouse.x * 7 * free);
    const el = THREE.MathUtils.degToRad(Math.max(4, mix("el") - mouse.y * 4 * free));
    const d = dist(c0) * (dist(c1) / dist(c0)) ** k;
    aim.set(mix("x"), mix("y"), 0);
    eye.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(d).add(aim);
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };

  const tags = labels.map((el) => ({ el, stage: Number(el.dataset.stage), unit: byName.get(el.dataset.part ?? "") }));
  const size = { w: 1, h: 1 };
  const draw = (u: number) => {
    const t = span(u, PLAY + 0.45, LAST - 0.15) * 6.7;
    const playing = t > 0;
    if (playing) {
      units.forEach((x) => place(x, 1));
      pose(t);
    } else {
      pose(0);
      units.forEach((x) => {
        x.k = -1;
        place(x, span(u, x.from, x.to));
      });
    }
    const loose = t >= DROP;
    if (loose && cone.parent !== world) world.add(cone);
    if (!loose && cone.parent !== claw) claw.add(cone);
    if (loose) {
      const k = clamp01((t - DROP) / 0.5);
      cone.position.set(dropAt.x, dropAt.y - fall * k * k, dropAt.z);
      cone.quaternion.identity();
    } else if (playing) {
      cone.position.copy(coneHome.p);
      cone.quaternion.copy(coneHome.q);
    }
    const rise = ease(span(u, PLAY, PLAY + 0.4));
    goal.forEach((g) => {
      g.visible = rise > 0.01;
      g.parent!.scale.y = Math.max(rise, 0.01);
    });
    stretchRope(ease(span(u, 5.72, 5.86)));
    setCamera(u);
    renderer.render(scene, camera);

    for (const { el, stage, unit } of tags) {
      const show = !!unit && !still && u > unit.to - 0.02 && u < stage + 1.02;
      el.style.opacity = show ? "1" : "0";
      if (!show) continue;
      a.copy(unit.center).project(camera);
      el.style.transform = `translate(${((a.x + 1) / 2) * size.w}px, ${((1 - a.y) / 2) * size.h}px)`;
    }
  };

  let target = still ? PLAY - 0.01 : 0;
  let now = -1;
  let raf = 0;
  let last = 0;
  // Só desenha quando algo mudou: parado, não gasta bateria
  const loop = (time: number) => {
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    const chase = 1 - Math.exp(-dt * 7);
    now += (target - now) * chase;
    mouse.x += (mouse.tx - mouse.x) * chase;
    mouse.y += (mouse.ty - mouse.y) * chase;
    const rest = Math.abs(target - now) < 0.0008 && Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) < 0.002;
    if (rest) now = target;
    draw(now);
    raf = rest ? 0 : requestAnimationFrame(loop);
  };
  const wake = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };

  // Prepara os materiais antes de aparecer, para a primeira rolagem não engasgar
  await renderer.compileAsync(scene, camera);

  const ro = new ResizeObserver(() => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    size.w = width;
    size.h = height;
    renderer.setSize(width, height, false);
    layOut(width, height);
    if (now < 0) now = target;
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
    setTarget: (u) => {
      if (still || u === target) return;
      target = u;
      wake();
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      world.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
