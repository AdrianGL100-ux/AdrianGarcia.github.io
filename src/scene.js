import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

// ─────────────────────────────────────────────────────────────
//  Mundo voxel: isla nocturna con un monitor-faro que escribe código
//  y barre la isla con su haz de luz. La cámara recorre el mapa con
//  el scroll (una parada por sección), como un selector de niveles.
// ─────────────────────────────────────────────────────────────

// ───────── ruido ─────────
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < 4; i++) {
    s += a * vnoise(x * f, y * f);
    f *= 2;
    a *= 0.5;
  }
  return s;
}
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const smooth = (e0, e1, x) => {
  const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1);
  return t * t * (3 - 2 * t);
};

// ───────── paleta ─────────
const C = {
  grass: ['#4f8f3a', '#5a9a3f', '#47823a', '#62a447'],
  dirt: '#7a5a3a',
  stone: ['#7d838f', '#8a909c', '#737985'],
  stoneLight: ['#a4aab5', '#9aa0ab'],
  sand: ['#d9c38d', '#cfb77f'],
  wood: '#6b4a2e',
  leaves: ['#2f6b34', '#367a3a', '#2a5f30', '#3d8441'],
  cloud: '#d9def0',
};

// Lugares fijos del mapa (en voxels)
const SITES = {
  tower: { x: -8, z: -6, r: 4, h: 7 },
  meadow: { x: 8, z: 5, r: 7, h: 2 },
  castle: { x: 5, z: -16, r: 5, h: 5 },
  camp: { x: -15, z: 12, r: 2.5, h: 1 },
};
const FLAG_SPOTS = [
  [-19, 3],
  [-15, 9],
  [-9, 15],
  [-2, 18],
  [5, 19],
  [12, 16],
  [17, 11],
];

const CODE = [
  'class Player extends Entity {',
  '  constructor(world) {',
  '    super(world);',
  "    this.sprite = load('hero.png');",
  '    this.hp = 100;',
  '  }',
  '',
  '  update(dt) {',
  '    this.vel.y -= GRAVITY * dt;',
  '    if (input.jump && this.grounded) {',
  '      this.vel.y = JUMP_FORCE;',
  "      sfx.play('jump');",
  '    }',
  '    this.move(this.vel.scale(dt));',
  '  }',
  '}',
  '',
  '// TODO: más niveles',
  'world.spawn(new Player(world));',
  'game.start();',
];

export function createScene(canvas, { mobile, reducedMotion, flagCount = 4, portalColors = [] }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  const dpr = Math.min(window.devicePixelRatio, mobile ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMappingExposure = 1.35;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const FOG = new THREE.Color().setRGB(0.06, 0.065, 0.15); // mismo tono que el horizonte del cielo
  scene.fog = new THREE.FogExp2(FOG, mobile ? 0.011 : 0.0085);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 600);

  // ───────── cielo ─────────
  const moonDir = new THREE.Vector3(-0.55, 0.42, -0.72).normalize();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uMoon: { value: moonDir } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uMoon; varying vec3 vDir;
        void main(){
          float y = clamp(vDir.y, -0.2, 1.0);
          vec3 top = vec3(0.004, 0.006, 0.02);
          vec3 mid = vec3(0.02, 0.03, 0.09);
          vec3 hor = vec3(0.06, 0.065, 0.15);
          vec3 col = mix(hor, mid, smoothstep(0.0, 0.18, y));
          col = mix(col, top, smoothstep(0.18, 0.75, y));
          float m = dot(normalize(vDir), uMoon);
          col += vec3(0.62, 0.66, 0.75) * smoothstep(0.9993, 0.9996, m);
          col += vec3(0.25, 0.3, 0.55) * pow(max(m, 0.0), 220.0) * 0.5;
          col += vec3(0.12, 0.13, 0.28) * pow(max(m, 0.0), 30.0) * 0.2;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  scene.add(sky);

  const starN = mobile ? 700 : 1500;
  const starPos = new Float32Array(starN * 3);
  for (let i = 0; i < starN; i++) {
    const th = rnd(0, Math.PI * 2);
    const y = rnd(0.05, 1);
    const r = Math.sqrt(1 - y * y);
    starPos.set([Math.cos(th) * r * 350, y * 350, Math.sin(th) * r * 350], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0xcfd6ff, transparent: true, opacity: 0.8, fog: false, depthWrite: false }),
  );
  scene.add(stars);

  // ───────── luces ─────────
  scene.add(new THREE.HemisphereLight(0x6f86d6, 0x2a2238, 1.5));
  const moon = new THREE.DirectionalLight(0xb4c4ff, 3.4);
  moon.position.copy(moonDir).multiplyScalar(80);
  moon.castShadow = true;
  moon.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 220 });
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.05;
  scene.add(moon);

  // ───────── terreno voxel ─────────
  const R = mobile ? 22 : 27;
  const heights = new Map();
  const key = (x, z) => `${x},${z}`;
  const zoneBlend = (x, z, h) => {
    let out = h;
    for (const s of Object.values(SITES)) {
      const d = Math.hypot(x - s.x, z - s.z);
      const w = 1 - smooth(s.r, s.r + 3, d);
      out = out * (1 - w) + s.h * w;
    }
    return out;
  };

  const flagSpots = FLAG_SPOTS.slice(0, Math.max(1, Math.min(flagCount, FLAG_SPOTS.length))).map(([x, z]) => [
    Math.round((x * R) / 27),
    Math.round((z * R) / 27),
  ]);

  for (let x = -R - 4; x <= R + 4; x++) {
    for (let z = -R - 4; z <= R + 4; z++) {
      const d = Math.hypot(x, z) / R + (fbm(x * 0.07 + 11, z * 0.07 + 5) - 0.5) * 0.35;
      if (d > 1.18) continue;
      let h = (1 - Math.pow(Math.min(d, 1.2), 2)) * 9 + (fbm(x * 0.09 + 3, z * 0.09 + 7) - 0.5) * 9 - 0.5;
      if (d > 1) h = -1 - (d - 1) * 12;
      h = zoneBlend(x, z, h);
      for (const [fx, fz] of flagSpots) if (Math.hypot(x - fx, z - fz) < 2) h = Math.max(h, 2);
      heights.set(key(x, z), Math.max(-3, Math.round(h)));
    }
  }
  const H = (x, z) => (heights.has(key(x, z)) ? heights.get(key(x, z)) : -4);

  const boxes = []; // { x, y, z, color, s? }
  const glow = []; // cubos emisivos
  const col = new THREE.Color();
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  for (const [k, h] of heights) {
    const [x, z] = k.split(',').map(Number);
    const mh = Math.min(H(x + 1, z), H(x - 1, z), H(x, z + 1), H(x, z - 1));
    const from = Math.max(-3, Math.min(mh, h - 1) + 1);
    for (let y = from; y <= h; y++) {
      let c;
      if (h <= 1) c = pick(C.sand);
      else if (y === h) c = h >= 9 ? pick(C.stoneLight) : pick(C.grass);
      else if (y >= h - 2) c = C.dirt;
      else c = pick(C.stone);
      boxes.push({ x, y: y - 0.5, z, color: c });
    }
  }

  const topOf = (x, z) => H(Math.round(x), Math.round(z));
  const reserved = (x, z) =>
    Object.values(SITES).some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 2.5) ||
    flagSpots.some(([fx, fz]) => Math.hypot(x - fx, z - fz) < 3);

  // árboles
  for (const [k, h] of heights) {
    const [x, z] = k.split(',').map(Number);
    if (h < 2 || h > 8 || reserved(x, z) || Math.random() > 0.045) continue;
    if (Math.random() < 0.35) {
      // pino
      const ph = 3 + Math.floor(Math.random() * 2);
      for (let y = 1; y <= ph; y++) boxes.push({ x, y: h + y - 0.5, z, color: C.wood });
      const pine = pick(['#1f5a3a', '#24653f', '#1c4f36']);
      [[2, 0], [1, 1], [1, 2], [0, 3], [0, 4]].forEach(([rad, dy]) => {
        for (let dx = -rad; dx <= rad; dx++)
          for (let dz = -rad; dz <= rad; dz++)
            if (Math.abs(dx) + Math.abs(dz) <= rad + (rad > 1 ? 1 : 0)) boxes.push({ x: x + dx, y: h + ph + dy - 0.5, z: z + dz, color: pine });
      });
      continue;
    }
    const th = 2 + Math.floor(Math.random() * 2);
    for (let y = 1; y <= th; y++) boxes.push({ x, y: h + y - 0.5, z, color: C.wood });
    const leaf = pick(C.leaves);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (let dy = 0; dy < 2; dy++) {
          if (Math.abs(dx) + Math.abs(dz) === 2 && dy === 1) continue;
          boxes.push({ x: x + dx, y: h + th + dy + 0.5, z: z + dz, color: Math.random() < 0.3 ? pick(C.leaves) : leaf });
        }
    boxes.push({ x, y: h + th + 2.5, z, color: leaf });
  }

  // torre del faro
  const T = SITES.tower;
  const towerTop = T.h + 6;
  for (let y = T.h + 1; y <= towerTop; y++)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        boxes.push({ x: T.x + dx, y: y - 0.5, z: T.z + dz, color: (y + dx + dz) % 3 === 0 ? C.stone[2] : C.stone[0] });
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++) if (Math.abs(dx) === 2 || Math.abs(dz) === 2) boxes.push({ x: T.x + dx, y: towerTop + 0.5, z: T.z + dz, color: C.stoneLight[0] });

  // castillo
  const K = SITES.castle;
  const wall = (x, z, top) => {
    for (let y = 1; y <= top; y++) boxes.push({ x, y: K.h + y - 0.5, z, color: (x + z + y) % 4 === 0 ? C.stone[2] : C.stoneLight[1] });
  };
  for (let dx = -4; dx <= 4; dx++)
    for (let dz = -4; dz <= 4; dz++) {
      const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4;
      const corner = Math.abs(dx) >= 3 && Math.abs(dz) >= 3;
      if (corner) wall(K.x + dx, K.z + dz, 7 + ((dx + dz) % 2 === 0 ? 1 : 0));
      else if (edge) {
        if (dz === 4 && Math.abs(dx) <= 1) {
          if (dx === 0) wall(K.x + dx, K.z + dz, 0);
          for (let y = 3; y <= 4; y++) boxes.push({ x: K.x + dx, y: K.h + y - 0.5, z: K.z + dz, color: C.stoneLight[1] });
          continue;
        }
        wall(K.x + dx, K.z + dz, 4 + ((dx + dz) % 2 === 0 ? 1 : 0));
      } else if (Math.abs(dx) <= 1 && Math.abs(dz) <= 1) wall(K.x + dx, K.z + dz, 10);
    }
  for (const [wx, wy, wz] of [
    [0, 7, 1.6],
    [0, 9, 1.6],
    [-4.6, 5, 3],
    [4.6, 5, -3],
    [1.6, 8, 0],
  ])
    glow.push({ x: K.x + wx, y: K.h + wy, z: K.z + wz, color: '#ffcf6b', s: 0.5 });

  // campamento
  const P = SITES.camp;
  for (const [dx, dz] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ])
    boxes.push({ x: P.x + dx * 0.7, y: P.h + 0.25, z: P.z + dz * 0.7, color: C.stone[1], s: 0.5 });
  boxes.push({ x: P.x + 2.2, y: P.h + 0.3, z: P.z - 0.4, color: C.wood, s: 0.6 });
  boxes.push({ x: P.x - 2.1, y: P.h + 0.3, z: P.z + 0.8, color: C.wood, s: 0.6 });

  // banderas (checkpoints de la trayectoria)
  const flags = [];
  flagSpots.forEach(([x, z], i) => {
    const h = topOf(x, z);
    for (let y = 1; y <= 4; y++) boxes.push({ x, y: h + y - 0.5, z, color: '#c9ccd6', s: 0.3 });
    glow.push({ x, y: h + 4.4, z, color: '#ffe27a', s: 0.45 });
    flags.push({ x, y: h + 3.6, z, i });
    // antorchas a ambos lados
    glow.push({ x: x + 1.2, y: h + 1.1, z: z + 0.6, color: '#ff9a3c', s: 0.3 });
  });

  // portales (proyectos) sobre plataformas en el mar
  const portals = [];
  const pCount = Math.max(1, portalColors.length);
  for (let i = 0; i < pCount; i++) {
    const a = -0.95 + (i / Math.max(1, pCount - 1)) * 1.6;
    const pr = R + 8;
    const px = Math.round(Math.cos(a) * pr);
    const pz = Math.round(Math.sin(a) * pr);
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > 3) continue;
        boxes.push({ x: px + dx, y: 0.5, z: pz + dz, color: pick(C.stone) });
        if (Math.abs(dx) + Math.abs(dz) <= 1) boxes.push({ x: px + dx, y: -0.5, z: pz + dz, color: C.stone[2] });
      }
    const yaw = Math.atan2(-px, -pz); // mira a la isla
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    for (let k = -2; k <= 2; k++)
      for (let y = 1; y <= 6; y++) {
        const isFrame = Math.abs(k) === 2 || y === 1 || y === 6;
        if (!isFrame) continue;
        boxes.push({ x: px + right.x * k, y: y + 0.5, z: pz + right.z * k, color: '#3b3550' });
      }
    portals.push({ x: px, z: pz, yaw, color: portalColors[i] || '#7c5cff' });
  }

  // nubes voxel
  const cloudBoxes = [];
  for (let c = 0; c < (mobile ? 5 : 9); c++) {
    const cx = rnd(-70, 70), cz = rnd(-70, 40), cy = rnd(26, 40);
    const n = 6 + Math.floor(Math.random() * 8);
    for (let i = 0; i < n; i++)
      cloudBoxes.push({ x: cx + Math.round(rnd(-4, 4)) * 1.5, y: cy + Math.round(rnd(0, 1)) * 1.5, z: cz + Math.round(rnd(-2, 2)) * 1.5, color: C.cloud, s: 1.5 });
  }

  // ───────── mallas instanciadas ─────────
  const box = new THREE.BoxGeometry(1, 1, 1);
  const m4 = new THREE.Matrix4();
  const tmpS = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  function instanced(list, material, boost = 1) {
    const mesh = new THREE.InstancedMesh(box, material, list.length);
    list.forEach((b, i) => {
      const s = b.s || 1;
      m4.compose(tmpP.set(b.x, b.y, b.z), quat, tmpS.set(s, s, s));
      mesh.setMatrixAt(i, m4);
      col.set(b.color);
      if (!b.s) col.offsetHSL(0, 0, rnd(-0.025, 0.025));
      if (boost !== 1) col.multiplyScalar(boost);
      mesh.setColorAt(i, col);
    });
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }
  const world = new THREE.Group();
  scene.add(world);
  // material de bloque: textura pixelada procedural + bordes oscurecidos (AO falso)
  const voxelMat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0 });
  voxelMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vVoxUv;\nvarying vec3 vVoxPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvVoxUv = uv;\nvVoxPos = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vVoxUv;\nvarying vec3 vVoxPos;\nfloat vHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 cell = floor(vVoxUv * 8.0);
        float nz = vHash(cell + vVoxPos.xz * 3.1 + vVoxPos.y * 7.7);
        diffuseColor.rgb *= 0.86 + nz * 0.24;
        float edge = min(min(vVoxUv.x, 1.0 - vVoxUv.x), min(vVoxUv.y, 1.0 - vVoxUv.y));
        diffuseColor.rgb *= mix(0.6, 1.0, smoothstep(0.0, 0.08, edge));`,
      );
  };
  const terrain = instanced(boxes, voxelMat);
  terrain.castShadow = true;
  terrain.receiveShadow = true;
  world.add(terrain);
  world.add(instanced(glow, new THREE.MeshBasicMaterial({ toneMapped: false }), 3.5));
  const clouds = instanced(cloudBoxes, new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, opacity: 0.35, emissive: 0x0a0e22 }));
  scene.add(clouds);

  // ───────── monitor-faro ─────────
  const lookDir = new THREE.Vector3(1, 0, 0.9).normalize();
  const monYaw = Math.atan2(lookDir.x, lookDir.z);
  const monitor = new THREE.Group();
  monitor.position.set(T.x, towerTop + 1, T.z);
  monitor.rotation.y = monYaw;
  world.add(monitor);
  const shadowAll = (o) => o.traverse((c) => c.isMesh && (c.castShadow = c.receiveShadow = true));

  const casingMat = new THREE.MeshStandardMaterial({ color: '#d6cdb5', roughness: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#2a2833', roughness: 0.8 });
  const stand = new THREE.Mesh(new THREE.BoxGeometry(3, 1, 3), casingMat);
  stand.position.y = 0.5;
  monitor.add(stand);
  const casing = new THREE.Mesh(new THREE.BoxGeometry(10, 7.4, 6), casingMat);
  casing.position.set(0, 4.7, -0.6);
  monitor.add(casing);
  const back = new THREE.Mesh(new THREE.BoxGeometry(7, 5.4, 3), casingMat);
  back.position.set(0, 4.7, -4.6);
  monitor.add(back);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(9, 6.4, 0.4), darkMat);
  bezel.position.set(0, 4.8, 2.5);
  monitor.add(bezel);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.2), new THREE.MeshBasicMaterial({ color: '#5dff8a', toneMapped: false }));
  led.position.set(4.2, 1.4, 2.45);
  monitor.add(led);

  // pantalla con código escribiéndose
  const sc = document.createElement('canvas');
  sc.width = 640;
  sc.height = 440;
  const sctx = sc.getContext('2d');
  const screenTex = new THREE.CanvasTexture(sc);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 4;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 5.6), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.set(0, 4.8, 2.72);
  monitor.add(screen);
  screen.material.color.setScalar(1.5);
  [stand, casing, back, bezel].forEach((m) => (m.castShadow = m.receiveShadow = true));

  const TOKENS = /(\/\/.*$|'[^']*'|\b(?:class|extends|constructor|super|this|if|new|return|const)\b|\b[A-Z_]{3,}\b|\b\d+\b)/g;
  const colorFor = (t) => {
    if (t.startsWith('//')) return '#5c6890';
    if (t.startsWith("'")) return '#a3e67a';
    if (/^\d/.test(t)) return '#ffb36b';
    if (/^[A-Z_]{3,}$/.test(t)) return '#ff7ab6';
    return '#b79bff';
  };
  let typed = 0;
  let pause = 0;
  const totalChars = CODE.reduce((s, l) => s + l.length + 1, 0);
  function drawScreen(t) {
    const W = sc.width, Hh = sc.height;
    sctx.fillStyle = '#070b1c';
    sctx.fillRect(0, 0, W, Hh);
    sctx.fillStyle = '#121a3a';
    sctx.fillRect(0, 0, W, 34);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
      sctx.fillStyle = c;
      sctx.beginPath();
      sctx.arc(22 + i * 22, 17, 6, 0, Math.PI * 2);
      sctx.fill();
    });
    sctx.fillStyle = '#8a93c0';
    sctx.font = '15px "JetBrains Mono", monospace';
    sctx.fillText('player.js — adrian@dev', 100, 22);

    sctx.font = '19px "JetBrains Mono", monospace';
    const lh = 24;
    const maxLines = 15;
    let remaining = typed;
    const visible = [];
    for (const line of CODE) {
      if (remaining <= 0) break;
      visible.push(line.slice(0, remaining));
      remaining -= line.length + 1;
    }
    const start = Math.max(0, visible.length - maxLines);
    visible.slice(start).forEach((line, i) => {
      const y = 62 + i * lh;
      sctx.fillStyle = '#3a4470';
      sctx.fillText(String(start + i + 1).padStart(2, ' '), 14, y);
      let x = 52;
      let last = 0;
      line.replace(TOKENS, (m, _g, off) => {
        const plain = line.slice(last, off);
        sctx.fillStyle = '#e6e9ff';
        sctx.fillText(plain, x, y);
        x += sctx.measureText(plain).width;
        sctx.fillStyle = colorFor(m);
        sctx.fillText(m, x, y);
        x += sctx.measureText(m).width;
        last = off + m.length;
        return m;
      });
      const rest = line.slice(last);
      sctx.fillStyle = '#e6e9ff';
      sctx.fillText(rest, x, y);
      x += sctx.measureText(rest).width;
      if (i === visible.slice(start).length - 1 && Math.floor(t * 2) % 2 === 0) {
        sctx.fillStyle = '#7cf3ff';
        sctx.fillRect(x + 2, y - 17, 10, 21);
      }
    });
    // scanlines
    sctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < Hh; y += 3) sctx.fillRect(0, y, W, 1);
    screenTex.needsUpdate = true;
  }

  const screenWorld = new THREE.Vector3();
  monitor.updateMatrixWorld(true);
  screen.getWorldPosition(screenWorld);

  const screenLight = new THREE.PointLight(0x7cc8ff, 60, 30, 1.6);
  screenLight.position.copy(screenWorld).addScaledVector(lookDir, 2);
  scene.add(screenLight);

  // haz de luz
  const BEAM_LEN = 75;
  const beamGeo = new THREE.ConeGeometry(11, BEAM_LEN, 40, 1, true);
  beamGeo.translate(0, -BEAM_LEN / 2, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(
    beamGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uLen: { value: BEAM_LEN }, uTime: { value: 0 } },
      vertexShader: `
        uniform float uLen; varying float vAlong; varying float vFres; varying vec3 vLocal;
        void main(){
          vAlong = clamp(position.z / uLen, 0.0, 1.0);
          vLocal = position;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normalize(normalMatrix * normal);
          vFres = abs(dot(n, normalize(-mv.xyz)));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uTime; varying float vAlong; varying float vFres; varying vec3 vLocal;
        void main(){
          float a = pow(vFres, 2.2) * pow(1.0 - vAlong, 1.4) * smoothstep(0.0, 0.04, vAlong);
          float dust = 0.85 + 0.15 * sin(vLocal.z * 0.8 - uTime * 2.0 + vLocal.x);
          vec3 c = mix(vec3(1.0, 0.95, 0.8), vec3(1.0, 0.72, 0.35), vAlong);
          gl_FragColor = vec4(c * a * 1.1 * dust, 1.0);
        }`,
    }),
  );
  beam.position.copy(screenWorld).addScaledVector(lookDir, 0.3);
  scene.add(beam);

  const spot = new THREE.SpotLight(0xffd59a, 4000, 140, 0.22, 0.6, 1.3);
  spot.position.copy(beam.position);
  spot.castShadow = !mobile;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0006;
  spot.shadow.normalBias = 0.05;
  scene.add(spot);
  scene.add(spot.target);

  // ───────── máscara de costa para la espuma ─────────
  const OFF = R + 4;
  const MS = 2 * OFF + 1;
  let mask = new Float32Array(MS * MS);
  for (const [k, h] of heights) {
    if (h < 1) continue;
    const [x, z] = k.split(',').map(Number);
    mask[(z + OFF) * MS + (x + OFF)] = 1;
  }
  for (let pass = 0; pass < 3; pass++) {
    for (const horiz of [true, false]) {
      const out = new Float32Array(MS * MS);
      for (let j = 0; j < MS; j++)
        for (let i = 0; i < MS; i++) {
          let sum = 0, n = 0;
          for (let d = -2; d <= 2; d++) {
            const ii = horiz ? i + d : i, jj = horiz ? j : j + d;
            if (ii < 0 || jj < 0 || ii >= MS || jj >= MS) continue;
            sum += mask[jj * MS + ii];
            n++;
          }
          out[j * MS + i] = sum / n;
        }
      mask = out;
    }
  }
  const maskBytes = new Uint8Array(MS * MS);
  for (let i = 0; i < mask.length; i++) maskBytes[i] = Math.min(255, mask[i] * 255);
  const maskTex = new THREE.DataTexture(maskBytes, MS, MS, THREE.RedFormat, THREE.UnsignedByteType);
  maskTex.magFilter = maskTex.minFilter = THREE.LinearFilter;
  maskTex.needsUpdate = true;

  // ───────── agua ─────────
  const waterU = {
    uTime: { value: 0 },
    uBeam: { value: new THREE.Vector3(30, 0, 30) },
    uFog: { value: FOG },
    uMoon: { value: moonDir },
    uMask: { value: maskTex },
    uOff: { value: OFF },
    uSize: { value: MS },
  };
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1400, mobile ? 120 : 220, mobile ? 120 : 220),
    new THREE.ShaderMaterial({
      transparent: true,
      uniforms: waterU,
      vertexShader: `
        uniform float uTime; varying vec3 vW; varying float vH;
        void main(){
          vec4 w = modelMatrix * vec4(position, 1.0);
          float h = sin(w.x * 0.18 + uTime * 0.9) * 0.12 + sin(w.z * 0.23 - uTime * 1.1) * 0.1 + sin((w.x + w.z) * 0.5 + uTime * 1.7) * 0.04;
          w.y += h;
          vW = w.xyz; vH = h;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uBeam; uniform vec3 uFog; uniform vec3 uMoon;
        uniform sampler2D uMask; uniform float uOff; uniform float uSize;
        varying vec3 vW; varying float vH;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          vec3 deep = vec3(0.015, 0.05, 0.13);
          vec3 shallow = vec3(0.04, 0.16, 0.3);
          float r = length(vW.xz);
          vec3 col = mix(shallow, deep, smoothstep(20.0, 45.0, r));
          col += vec3(0.05, 0.08, 0.16) * smoothstep(0.0, 0.25, vH);

          // aguas poco profundas y espuma en la orilla
          float m = texture2D(uMask, (vW.xz + uOff + 0.5) / uSize).r;
          col = mix(col, vec3(0.06, 0.32, 0.42), smoothstep(0.0, 0.45, m) * 0.7);
          float band = sin(m * 26.0 - uTime * 1.6) * 0.5 + 0.5;
          float foam = smoothstep(0.06, 0.25, m) * (1.0 - smoothstep(0.42, 0.55, m)) * smoothstep(0.55, 0.75, band);
          col += vec3(0.75, 0.88, 1.0) * foam * 0.6;
          col += vec3(0.85, 0.95, 1.0) * smoothstep(0.42, 0.52, m) * (1.0 - smoothstep(0.52, 0.6, m)) * 0.16;

          // charco de luz del faro
          float d = distance(vW.xz, uBeam.xz);
          float spotA = exp(-d * d / 260.0);
          float glit = step(0.86, hash(floor(vW.xz * 2.0) + floor(uTime * 6.0)));
          col += vec3(1.0, 0.78, 0.42) * spotA * (0.5 + glit * 0.45);

          // reflejo de la luna
          vec3 V = normalize(cameraPosition - vW);
          vec3 Hh = normalize(V + uMoon);
          float spec = pow(max(Hh.y, 0.0), 400.0);
          float sparkle = step(0.75, hash(floor(vW.xz * 1.5) + floor(uTime * 3.0)));
          col += vec3(0.6, 0.7, 1.0) * spec * (0.4 + sparkle);

          float fd = length(cameraPosition - vW);
          col = mix(col, uFog, smoothstep(50.0, 260.0, fd));
          gl_FragColor = vec4(col, 0.9);
        }`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.15;
  scene.add(water);

  // ───────── portales ─────────
  const portalMat = (color) =>
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
        void main(){
          vec2 p = vUv - 0.5; p.x *= 0.75;
          float r = length(p);
          float a = atan(p.y, p.x);
          float sw = sin(a * 4.0 + r * 30.0 - uTime * 3.0) * 0.5 + 0.5;
          vec3 c = (uColor * (0.6 + sw * 0.9) + vec3(1.0) * smoothstep(0.25, 0.0, r) * 0.5) * 2.2;
          float alpha = smoothstep(0.62, 0.2, r) * 0.95;
          gl_FragColor = vec4(c, alpha);
        }`,
    });
  const portalMeshes = portals.map((p) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 4.2), portalMat(p.color));
    m.position.set(p.x, 3.6, p.z);
    m.rotation.y = p.yaw;
    world.add(m);
    const l = new THREE.PointLight(new THREE.Color(p.color), 25, 12, 1.5);
    l.position.set(p.x, 3.6, p.z);
    world.add(l);
    return m;
  });

  // ───────── telas de las banderas ─────────
  const clothGeo = new THREE.PlaneGeometry(1.8, 1.1, 8, 4);
  clothGeo.translate(0.9, 0, 0);
  const clothMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      uniform float uTime; varying float vX;
      void main(){
        vec3 p = position;
        p.z += sin(p.x * 3.0 - uTime * 4.0) * 0.18 * p.x;
        vX = p.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `varying float vX; void main(){ vec3 c = mix(vec3(0.75,0.4,1.0), vec3(0.3,0.85,1.0), vX / 1.8); gl_FragColor = vec4(c * 0.9, 1.0); }`,
  });
  flags.forEach((f) => {
    const m = new THREE.Mesh(clothGeo, clothMat);
    m.position.set(f.x + 0.15, f.y, f.z);
    m.rotation.y = rnd(-0.6, 0.6);
    world.add(m);
  });

  // ───────── NPCs ─────────
  const npcs = [];
  const shirts = ['#e8505b', '#4da3ff', '#ffc145', '#7c5cff', '#35d0ba', '#ff7ab6', '#f2f2f2', '#9be15d'];
  const skin = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
  const nN = mobile ? 26 : 46;
  const bodyGeo = new THREE.BoxGeometry(0.62, 0.8, 0.4);
  const headGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const legGeo = new THREE.BoxGeometry(0.62, 0.45, 0.38);
  const M = SITES.meadow;
  for (let i = 0; i < nN; i++) {
    const a = rnd(0, Math.PI * 2);
    const r = Math.sqrt(Math.random()) * (M.r + 1);
    const x = M.x + Math.cos(a) * r;
    const z = M.z + Math.sin(a) * r;
    const g = new THREE.Group();
    const legs = new THREE.Mesh(legGeo, new THREE.MeshStandardMaterial({ color: '#2b3350' }));
    legs.position.y = 0.22;
    const body = new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ color: pick(shirts) }));
    body.position.y = 0.85;
    const head = new THREE.Mesh(headGeo, new THREE.MeshStandardMaterial({ color: pick(skin) }));
    head.position.y = 1.52;
    g.add(legs, body, head);
    const baseY = topOf(x, z);
    g.position.set(x, baseY, z);
    g.lookAt(T.x, baseY, T.z);
    g.scale.setScalar(rnd(0.9, 1.1));
    shadowAll(g);
    world.add(g);
    npcs.push({ g, baseY, phase: rnd(0, 10), jumpT: -1, next: rnd(1, 8) });
  }

  // ───────── hoguera ─────────
  const fireGroup = new THREE.Group();
  fireGroup.position.set(P.x, P.h, P.z);
  world.add(fireGroup);
  const fireCubes = [];
  ['#ffef9a', '#ffb347', '#ff6a2b', '#ff3d2e'].forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3.2), toneMapped: false }));
    m.scale.setScalar(0.9 - i * 0.16);
    m.position.set(rnd(-0.15, 0.15), 0.35 + i * 0.35, rnd(-0.15, 0.15));
    fireGroup.add(m);
    fireCubes.push(m);
  });
  const fireLight = new THREE.PointLight(0xff8a3c, 70, 18, 1.6);
  fireLight.position.set(P.x, P.h + 1.5, P.z);
  world.add(fireLight);

  // ───────── partículas: luciérnagas + brasas ─────────
  const FN = mobile ? 50 : 110;
  const ffPos = new Float32Array(FN * 3);
  const ffSeed = [];
  for (let i = 0; i < FN; i++) {
    const ember = i < FN * 0.3;
    ffSeed.push({
      ember,
      x: ember ? P.x : rnd(-R, R),
      z: ember ? P.z : rnd(-R, R),
      y: ember ? P.h : rnd(2, 10),
      ph: rnd(0, 10),
      sp: rnd(0.4, 1),
    });
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const fireflies = new THREE.Points(
    ffGeo,
    new THREE.PointsMaterial({ size: 0.28, color: 0xffd27a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  scene.add(fireflies);

  // ───────── símbolos de código flotando ─────────
  const glyphs = [];
  const GLYPHS = ['</>', '{ }', '( )', ';', '=>', '#', '01', '★', '♥', '▶', 'λ', '[ ]'];
  const GCOL = ['#b79bff', '#7cf3ff', '#ffb36b', '#ff7ab6', '#a3e67a'];
  const glyphTex = (txt, color) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.font = 'bold 56px "JetBrains Mono", monospace';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.shadowColor = color;
    x.shadowBlur = 18;
    x.fillStyle = color;
    x.fillText(txt, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  for (let i = 0; i < (mobile ? 12 : 22); i++) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glyphTex(pick(GLYPHS), pick(GCOL)), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    );
    const a = rnd(0, Math.PI * 2);
    const r = rnd(4, 16);
    s.userData = { x: T.x + Math.cos(a) * r, z: T.z + Math.sin(a) * r, y0: rnd(6, 14), ph: rnd(0, 1), sp: rnd(0.05, 0.12), sc: rnd(1.2, 2.2) };
    s.scale.setScalar(s.userData.sc);
    world.add(s);
    glyphs.push(s);
  }

  // ───────── postprocesado ─────────
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(dpr);
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  if (!mobile) {
    const gtao = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
    gtao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.4, thickness: 1.5, scale: 1.2, samples: 12 });
    gtao.blendIntensity = 0.9;
    // sprites, agua, haz y portales no deben generar oclusión
    const noAO = [water, beam, clouds, ...glyphs, ...portalMeshes];
    const baseOverride = gtao.overrideVisibility.bind(gtao);
    gtao.overrideVisibility = () => {
      baseOverride();
      noAO.forEach((o) => (o.visible = false));
    };
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.7, 0.6, 0.95);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  if (!mobile) composer.addPass(new SMAAPass(window.innerWidth * dpr, window.innerHeight * dpr));

  // ───────── recorrido de cámara ─────────
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const camPts = mobile
    ? [v(30, 20, 40), v(14, 26, 22), v(-36, 30, 44), v(70, 24, 6), v(34, 26, -50), v(-48, 20, 46)]
    : [v(30, 19, 40), v(10, 24, 16), v(-40, 30, 40), v(66, 22, 30), v(38, 26, -52), v(-44, 17, 42)];
  const tgtPts = mobile
    ? [v(-6, 12, -4), T ? v(T.x, towerTop + 5, T.z) : v(), v(-4, 2, 12), v(R + 8, 3, -6), v(K.x, K.h + 4, K.z), v(P.x, P.h + 1, P.z)]
    : [v(-22, 13, 4), v(T.x - 3, towerTop + 4.5, T.z - 5), v(-12, 1, 6), v(R - 2, 2, -12), v(K.x - 6, K.h + 3, K.z - 2), v(P.x - 5, P.h + 1, P.z - 3)];
  const camCurve = new THREE.CatmullRomCurve3(camPts, false, 'centripetal');
  const tgtCurve = new THREE.CatmullRomCurve3(tgtPts, false, 'centripetal');
  const camPos = new THREE.Vector3();
  const camTgt = new THREE.Vector3();

  let progress = 0;
  let progressTarget = 0;
  const intro = { t: reducedMotion ? 1 : 0 };
  let focus = 0;
  let focusTarget = 0;
  const focusPos = new THREE.Vector3();
  const mouse = new THREE.Vector2();
  const mouseTarget = new THREE.Vector2();
  window.addEventListener('pointermove', (e) => {
    mouseTarget.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  });

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.fov = camera.aspect < 0.8 ? 58 : 42;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
  }
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  const beamTarget = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let screenTimer = 0;
  let cheerT = -1;

  let paused = false;
  function tick() {
    if (paused) {
      requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const k = 1 - Math.pow(0.02, dt);

    // intro: la cámara baja desde lo alto
    if (intro.t < 1) intro.t = Math.min(1, intro.t + dt * 0.35);
    const ie = 1 - Math.pow(1 - intro.t, 3);

    progress += (progressTarget - progress) * k;
    const u = Math.min(Math.max(progress / (camPts.length - 1), 0), 1);
    camCurve.getPoint(u, camPos);
    tgtCurve.getPoint(u, camTgt);
    mouse.lerp(mouseTarget, k);
    camPos.x += mouse.x * 2.2;
    camPos.y += mouse.y * 1.2 + (1 - ie) * 40;
    camPos.z += (1 - ie) * 30;
    // zoom a la pantalla cuando la terminal está abierta
    focus += (focusTarget - focus) * k * 0.7;
    if (focus > 0.001) {
      const f = focus * focus * (3 - 2 * focus);
      focusPos.copy(screenWorld).addScaledVector(lookDir, 7.5);
      camPos.lerp(focusPos, f);
      camTgt.lerp(screenWorld, f);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTgt);

    // código en pantalla
    screenTimer += dt;
    if (screenTimer > 0.045) {
      screenTimer = 0;
      if (pause > 0) pause -= 0.045;
      else {
        typed += reducedMotion ? totalChars : 2;
        if (typed >= totalChars) {
          typed = totalChars;
          pause = 3;
        }
      }
      if (pause <= 0 && typed >= totalChars) typed = 0;
      drawScreen(t);
    }

    // barrido del faro
    const sweep = reducedMotion ? 0 : Math.sin(t * 0.32) * 0.75;
    const baseA = Math.atan2(lookDir.z, lookDir.x);
    const a = baseA + sweep;
    tmp.set(Math.cos(a), -0.32, Math.sin(a)).normalize();
    beamTarget.copy(beam.position).addScaledVector(tmp, 50);
    beam.lookAt(beamTarget);
    spot.target.position.copy(beamTarget);
    const tHit = beam.position.y / -tmp.y;
    waterU.uBeam.value.copy(beam.position).addScaledVector(tmp, tHit);
    beam.material.uniforms.uTime.value = t;
    led.material.color.setHSL(0.38, 1, 0.45 + Math.sin(t * 3) * 0.15);

    waterU.uTime.value = t;
    clothMat.uniforms.uTime.value = t;
    portalMeshes.forEach((m) => (m.material.uniforms.uTime.value = t));

    // NPCs: saltitos aleatorios
    if (!reducedMotion) {
      npcs.forEach((n) => {
        n.next -= dt;
        if ((n.next <= 0 || (cheerT > 0 && Math.random() < 0.08)) && n.jumpT < 0) {
          n.jumpT = 0;
          n.next = rnd(3, 10);
        }
        let y = n.baseY + Math.abs(Math.sin(t * 2 + n.phase)) * 0.04;
        if (n.jumpT >= 0) {
          n.jumpT += dt * 2.4;
          y += Math.sin(Math.min(n.jumpT, 1) * Math.PI) * 1.1;
          if (n.jumpT >= 1) n.jumpT = -1;
        }
        n.g.position.y = y;
      });
      if (cheerT > 0) cheerT -= dt;
    }

    // hoguera
    fireCubes.forEach((m, i) => {
      const f = 1 + Math.sin(t * (9 + i * 3) + i) * 0.12;
      m.scale.setScalar((0.9 - i * 0.16) * f);
      m.rotation.y = t * (0.6 + i * 0.4);
    });
    fireLight.intensity = 60 + Math.sin(t * 13) * 10 + Math.sin(t * 7.3) * 8;

    // luciérnagas y brasas
    ffSeed.forEach((s, i) => {
      if (s.ember) {
        const life = (t * s.sp * 0.8 + s.ph) % 1;
        ffPos[i * 3] = s.x + Math.sin(s.ph * 7 + life * 5) * 0.6 * life;
        ffPos[i * 3 + 1] = s.y + 0.8 + life * 6;
        ffPos[i * 3 + 2] = s.z + Math.cos(s.ph * 5 + life * 4) * 0.6 * life;
      } else {
        ffPos[i * 3] = s.x + Math.sin(t * 0.3 * s.sp + s.ph) * 2;
        ffPos[i * 3 + 1] = s.y + Math.sin(t * 0.7 * s.sp + s.ph * 2) * 0.8;
        ffPos[i * 3 + 2] = s.z + Math.cos(t * 0.25 * s.sp + s.ph) * 2;
      }
    });
    ffGeo.attributes.position.needsUpdate = true;
    fireflies.material.opacity = 0.6 + Math.sin(t * 2) * 0.3;

    // glifos que suben
    glyphs.forEach((s) => {
      const d = s.userData;
      const life = (t * d.sp + d.ph) % 1;
      s.position.set(d.x + Math.sin(t * 0.5 + d.ph * 6) * 0.8, d.y0 + life * 12, d.z);
      s.material.opacity = Math.sin(life * Math.PI) * 0.9;
    });

    clouds.position.x = ((t * 0.6) % 160) - 40;
    stars.rotation.y = t * 0.003;

    composer.render();
    requestAnimationFrame(tick);
  }
  drawScreen(0);
  requestAnimationFrame(tick);

  // ───────── selección con el ratón: monitor y NPCs ─────────
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const monitorMeshes = [];
  monitor.traverse((o) => o.isMesh && monitorMeshes.push(o));
  const npcMeshes = [];
  npcs.forEach((n, i) =>
    n.g.traverse((o) => {
      if (o.isMesh) {
        o.userData.npc = i;
        npcMeshes.push(o);
      }
    }),
  );
  const pickables = [terrain, ...monitorMeshes, ...npcMeshes];
  const tmpV = new THREE.Vector3();

  return {
    setProgress(p) {
      progressTarget = p;
    },
    pick(x, y) {
      ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(pickables, false)[0];
      if (!hit || hit.object === terrain) return null;
      if (hit.object.userData.npc !== undefined) return { type: 'npc', index: hit.object.userData.npc };
      return { type: 'monitor' };
    },
    focusScreen(on) {
      focusTarget = on ? 1 : 0;
    },
    talk(i) {
      const n = npcs[i];
      if (!n) return;
      n.g.lookAt(camera.position.x, n.baseY, camera.position.z);
      n.jumpT = 0;
    },
    npcScreenPos(i) {
      const n = npcs[i];
      if (!n) return null;
      tmpV.copy(n.g.position);
      tmpV.y += 2.3;
      const dist = camera.position.distanceTo(tmpV);
      tmpV.project(camera);
      const visible = tmpV.z < 1 && Math.abs(tmpV.x) < 0.92 && Math.abs(tmpV.y) < 0.85 && dist < 70;
      return { x: ((tmpV.x + 1) / 2) * window.innerWidth, y: ((1 - tmpV.y) / 2) * window.innerHeight, visible };
    },
    npcCount: npcs.length,
    setPaused(v) {
      paused = v;
      if (!v) clock.getDelta();
    },
    cheer() {
      cheerT = 1.5;
    },
    sections: camPts.length,
  };
}
