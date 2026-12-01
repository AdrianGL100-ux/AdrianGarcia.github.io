import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ─────────────────────────────────────────────────────────────
//  "Code → World": un editor de cristal escribe código real y, a su
//  lado, ese código se compila en un objeto 3D que se construye arista
//  a arista. Cada sección de la página tiene su fichero y su objeto.
// ─────────────────────────────────────────────────────────────

const SNIPPETS = [
  {
    file: 'player.ts',
    lang: 'TypeScript',
    build: 'character',
    accent: '#9d8cff',
    code: [
      'export class Player extends Entity {',
      '  speed = 6;',
      '',
      '  update(dt: number) {',
      '    const dir = input.axis();',
      '    this.vel.lerp(dir.scale(this.speed), 0.2);',
      "    if (input.pressed('jump') && this.grounded)",
      '      this.vel.y = JUMP_FORCE;',
      '    this.move(this.vel.scale(dt));',
      '  }',
      '}',
      '',
      'world.spawn(new Player());',
    ],
  },
  {
    file: 'server.ts',
    lang: 'TypeScript',
    build: 'graph',
    accent: '#4de2ff',
    code: [
      'const app = express();',
      'app.use(auth.jwt());',
      '',
      "app.get('/api/projects', async (req, res) => {",
      "  const cached = await redis.get('projects');",
      '  if (cached) return res.json(JSON.parse(cached));',
      '',
      "  const rows = await db.query('SELECT * FROM projects');",
      "  await queue.publish('projects.read', rows.length);",
      "  await redis.set('projects', JSON.stringify(rows));",
      '  res.json(rows);',
      '});',
      '',
      'app.listen(3000);',
    ],
  },
  {
    file: 'deploy.yml',
    lang: 'YAML',
    build: 'globe',
    accent: '#5cf2a6',
    code: [
      'name: deploy',
      'on: [push]',
      '',
      'jobs:',
      '  ship:',
      '    runs-on: ubuntu-latest',
      '    steps:',
      '      - uses: actions/checkout@v4',
      '      - run: npm ci && npm test',
      '      - run: npm run build',
      '      - uses: actions/deploy-pages@v4',
      '        with:',
      '          regions: [eu, us, asia]',
    ],
  },
  {
    file: 'world.gen.ts',
    lang: 'TypeScript',
    build: 'terrain',
    accent: '#ffb347',
    code: [
      'const chunk = new Chunk(24, 24);',
      '',
      'for (const [x, z] of chunk.cells()) {',
      '  const h = fbm(x * 0.12, z * 0.12) * 6;',
      '  chunk.set(x, z, h);',
      '',
      '  if (h > 4.2) chunk.paint(x, z, ROCK);',
      '  else if (h < 0.6) chunk.paint(x, z, SAND);',
      '  else chunk.paint(x, z, GRASS);',
      '}',
      '',
      'chunk.bake();',
      'scene.add(chunk.mesh);',
    ],
  },
  {
    file: 'iridescent.glsl',
    lang: 'GLSL',
    build: 'knot',
    accent: '#ff5c8a',
    code: [
      'uniform float uTime;',
      'varying vec3 vNormal;',
      'varying vec3 vView;',
      '',
      'void main() {',
      '  float f = 1.0 - dot(vNormal, vView);',
      '  vec3 a = vec3(0.49, 0.36, 1.00);',
      '  vec3 b = vec3(0.30, 0.89, 1.00);',
      '  vec3 c = mix(a, b, f + 0.3 * sin(uTime));',
      '  gl_FragColor = vec4(c * (0.6 + f), 1.0);',
      '}',
    ],
  },
  {
    file: 'hello.ts',
    lang: 'TypeScript',
    build: 'character',
    accent: '#9d8cff',
    code: [
      "import { Adrian } from '@portfolio/dev';",
      '',
      'const dev = new Adrian();',
      '',
      "await dev.connect({ via: 'email' });",
      "dev.say('¿Hablamos?');",
      '',
      '// respuesta media: < 24h',
    ],
  },
];

const KEYWORDS =
  /\b(?:export|class|extends|const|let|if|else|for|of|return|await|async|new|import|from|void|uniform|varying|float|vec3|vec4|number|this|true|false)\b/;
const TOKENS =
  /(\/\/.*$|'[^']*'|\b(?:export|class|extends|const|let|if|else|for|of|return|await|async|new|import|from|void|uniform|varying|float|vec3|vec4|number|this|true|false)\b|\b[A-Z_]{3,}\b|\b\d+(?:\.\d+)?\b|^\s*[\w-]+:(?=\s|$)|\b[A-Z][a-zA-Z]+\b)/g;
const tokenColor = (t) => {
  if (t.startsWith('//')) return '#5c6890';
  if (t.startsWith("'")) return '#a3e67a';
  if (/^\d/.test(t)) return '#ffb36b';
  if (KEYWORDS.test(t)) return '#c79bff';
  if (/^[A-Z_]{3,}$/.test(t)) return '#ff7ab6';
  if (/:$/.test(t)) return '#7cc8ff';
  if (/^[A-Z]/.test(t)) return '#ffd479';
  return '#e6e9ff';
};

const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vnoise = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2, y * 2) * 0.28 + vnoise(x * 4, y * 4) * 0.17;
const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

function textSprite(text, color = '#e6e9ff') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const x = c.getContext('2d');
  x.font = '600 30px "JetBrains Mono", monospace';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = 'rgba(10,12,28,0.75)';
  const w = x.measureText(text).width + 28;
  x.beginPath();
  x.roundRect(128 - w / 2, 10, w, 44, 10);
  x.fill();
  x.strokeStyle = color;
  x.lineWidth = 2;
  x.stroke();
  x.fillStyle = color;
  x.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(1.3, 0.325, 1);
  return s;
}

// ───────── constructores de objetos ─────────
// Cada uno devuelve { group, solids: Mesh[], extraEdges?: [a,b][] , tick?(t, built) }

function buildCharacter(accent) {
  const group = new THREE.Group();
  const armor = new THREE.MeshStandardMaterial({ color: '#c9cde0', roughness: 0.35, metalness: 0.6, flatShading: true });
  const cloth = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.6, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: '#23233a', roughness: 0.7, flatShading: true });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#7cf3ff').multiplyScalar(2.5), toneMapped: false });
  const blade = new THREE.MeshStandardMaterial({ color: '#e8f4ff', roughness: 0.15, metalness: 0.9, flatShading: true });
  const parts = [
    [[0.36, 0.72, 0.38], [-0.22, 0.36, 0], dark],
    [[0.36, 0.72, 0.38], [0.22, 0.36, 0], dark],
    [[0.96, 0.92, 0.56], [0, 1.18, 0], armor],
    [[0.98, 0.3, 0.58], [0, 0.86, 0], cloth],
    [[0.3, 0.84, 0.32], [-0.66, 1.16, 0], armor],
    [[0.3, 0.84, 0.32], [0.66, 1.16, 0], armor],
    [[0.74, 0.7, 0.7], [0, 1.98, 0], armor],
    [[0.54, 0.14, 0.06], [0, 2.0, 0.36], glow],
    [[0.1, 0.32, 0.1], [0.7, 0.78, 0.34], dark],
    [[0.44, 0.08, 0.14], [0.7, 0.96, 0.34], armor],
    [[0.1, 1.3, 0.05], [0.7, 1.65, 0.34], blade],
    [[0.08, 0.86, 0.66], [-0.86, 1.18, 0.18], cloth],
    [[0.1, 0.2, 0.2], [-0.91, 1.18, 0.18], armor],
  ];
  const solids = parts.map(([size, pos, mat]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat.clone());
    m.position.set(...pos);
    m.castShadow = true;
    group.add(m);
    return m;
  });
  group.position.y = -1.35;
  group.scale.setScalar(1.25);
  const holder = new THREE.Group();
  holder.add(group);
  return {
    group: holder,
    solids,
    tick(t, built) {
      group.position.y = -1.35 + Math.sin(t * 1.6) * 0.05 * built;
      holder.rotation.y = Math.sin(t * 0.4) * 0.5 - 0.35;
    },
  };
}

function buildGraph(accent) {
  const group = new THREE.Group();
  const nodes = [
    { id: 'Client', p: [-1.9, 1.3, 0.2], kind: 'box' },
    { id: 'API', p: [0, 0.35, 0.3], kind: 'box' },
    { id: 'Redis', p: [1.9, 1.35, -0.3], kind: 'box' },
    { id: 'Postgres', p: [1.7, -1.1, 0.4], kind: 'db' },
    { id: 'Queue', p: [-1.7, -1.05, 0.3], kind: 'box' },
    { id: 'Worker', p: [-0.1, -2.0, -0.2], kind: 'box' },
  ];
  const links = [
    [0, 1],
    [1, 2],
    [1, 3],
    [1, 4],
    [4, 5],
    [5, 3],
  ];
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#1a1d33', roughness: 0.3, metalness: 0.7 });
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(2.2), toneMapped: false });
  const solids = [];
  const labels = [];
  nodes.forEach((n) => {
    const geo = n.kind === 'db' ? new THREE.CylinderGeometry(0.42, 0.42, 0.8, 18, 1) : new THREE.BoxGeometry(0.95, 0.6, 0.6);
    const m = new THREE.Mesh(geo, bodyMat.clone());
    m.position.set(...n.p);
    m.castShadow = true;
    group.add(m);
    solids.push(m);
    const led = new THREE.Mesh(new THREE.BoxGeometry(n.kind === 'db' ? 0.5 : 0.6, 0.05, 0.02), ledMat.clone());
    led.position.set(n.p[0], n.p[1] + 0.05, n.p[2] + (n.kind === 'db' ? 0.42 : 0.31));
    group.add(led);
    solids.push(led);
    const l = textSprite(n.id, accent);
    l.position.set(n.p[0], n.p[1] + 0.68, n.p[2]);
    group.add(l);
    labels.push(l);
  });
  const extraEdges = links.map(([a, b]) => [new THREE.Vector3(...nodes[a].p), new THREE.Vector3(...nodes[b].p)]);
  const pulseMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(3), toneMapped: false });
  const pulses = links.map((_, i) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), pulseMat);
    s.userData = { link: i, off: Math.random() };
    group.add(s);
    return s;
  });
  return {
    group,
    solids,
    extraEdges,
    tick(t, built) {
      labels.forEach((l) => (l.material.opacity = smooth(0.7, 1, built)));
      pulses.forEach((s) => {
        const [a, b] = extraEdges[s.userData.link];
        const k = (t * 0.45 + s.userData.off) % 1;
        s.position.lerpVectors(a, b, k);
        s.visible = built > 0.98;
      });
      group.rotation.y = Math.sin(t * 0.3) * 0.25;
    },
  };
}

function latLon(lat, lon, r) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const th = ((lon + 180) * Math.PI) / 180;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}

function buildGlobe(accent) {
  const group = new THREE.Group();
  const R = 1.75;
  const sphere = new THREE.Mesh(
    new THREE.IcosahedronGeometry(R, 3),
    new THREE.MeshStandardMaterial({ color: '#0e1a2a', roughness: 0.4, metalness: 0.5, flatShading: true }),
  );
  sphere.castShadow = true;
  group.add(sphere);
  const home = latLon(38.35, -0.48, R); // Alicante
  const cities = [
    [40.7, -74],
    [51.5, -0.1],
    [35.7, 139.7],
    [37.8, -122.4],
    [-23.5, -46.6],
    [1.35, 103.8],
    [52.5, 13.4],
  ];
  const arcMat = new THREE.LineBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(1.6), transparent: true, toneMapped: false });
  const arcs = cities.map(([la, lo], i) => {
    const to = latLon(la, lo, R);
    const mid = home.clone().add(to).multiplyScalar(0.5);
    mid.setLength(R + 0.35 + home.distanceTo(to) * 0.35);
    const curve = new THREE.QuadraticBezierCurve3(home, mid, to);
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
    const line = new THREE.Line(geo, arcMat);
    line.userData = { off: i * 0.13, curve };
    group.add(line);
    return line;
  });
  const dotMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(3), toneMapped: false });
  const homeDot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), dotMat);
  homeDot.position.copy(home);
  group.add(homeDot);
  group.rotation.set(0.35, 2.2, 0);
  return {
    group,
    solids: [sphere],
    edgeThreshold: 1,
    tick(t, built) {
      group.rotation.y = 2.2 + t * 0.12;
      arcs.forEach((a) => {
        const k = (t * 0.35 + a.userData.off) % 1.4;
        a.geometry.setDrawRange(0, built > 0.98 ? Math.floor(Math.min(k, 1) * 49) : 0);
      });
      homeDot.visible = built > 0.5;
    },
  };
}

function buildTerrain() {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(4.6, 4.6, 20, 20);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const edge = 1 - smooth(1.6, 2.3, Math.max(Math.abs(x), Math.abs(z)));
    let h = (fbm(x * 0.55 + 4, z * 0.55 + 2) - 0.35) * 2.4 * edge;
    pos.setY(i, Math.max(h, 0.05));
  }
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  const colors = [];
  const c = new THREE.Color();
  const p = flat.attributes.position;
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    if (y < 0.08) c.set('#2a7bbd');
    else if (y < 0.25) c.set('#e2cf93');
    else if (y < 0.85) c.set(Math.random() < 0.5 ? '#5aa548' : '#4f9640');
    else if (y < 1.2) c.set('#8a8f9c');
    else c.set('#f2f4fa');
    for (let k = 0; k < 3; k++) colors.push(c.r, c.g, c.b);
  }
  flat.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 }));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  group.position.y = -0.9;
  group.rotation.x = 0.25;
  return {
    group,
    solids: [mesh],
    edgeThreshold: 1,
    tick(t) {
      group.rotation.y = t * 0.15;
    },
  };
}

function buildKnot() {
  const group = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `
      varying vec3 vNormal; varying vec3 vView;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uOpacity; varying vec3 vNormal; varying vec3 vView;
      void main(){
        float f = 1.0 - max(dot(vNormal, vView), 0.0);
        vec3 a = vec3(0.49, 0.36, 1.0);
        vec3 b = vec3(0.30, 0.89, 1.0);
        vec3 c = mix(a, b, clamp(f + 0.3 * sin(uTime + vNormal.y * 3.0), 0.0, 1.0));
        gl_FragColor = vec4(c * (0.22 + f * 0.95), uOpacity);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.TorusKnotGeometry(1.05, 0.3, 140, 18), mat);
  group.add(mesh);
  return {
    group,
    solids: [mesh],
    edgeThreshold: 1,
    tick(t, built) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uOpacity.value = smooth(0.7, 1, built);
      group.rotation.set(t * 0.2, t * 0.3, 0);
    },
  };
}

const BUILDERS = { character: buildCharacter, graph: buildGraph, globe: buildGlobe, terrain: buildTerrain, knot: buildKnot };

// Prepara el efecto de construcción: aristas que se dibujan + sólidos que aparecen
function makeBuildable(def) {
  const b = BUILDERS[def.build](def.accent);
  b.group.updateMatrixWorld(true);
  const edgeGeos = b.solids.map((m) => {
    const e = new THREE.EdgesGeometry(m.geometry, b.edgeThreshold ?? 20);
    m.updateMatrixWorld(true);
    // a coordenadas del grupo raíz
    const rel = new THREE.Matrix4().copy(b.group.matrixWorld).invert().multiply(m.matrixWorld);
    e.applyMatrix4(rel);
    return e;
  });
  if (b.extraEdges) {
    const pts = b.extraEdges.flat();
    edgeGeos.push(new THREE.BufferGeometry().setFromPoints(pts));
  }
  const merged = mergeGeometries(edgeGeos.map((g) => (g.index ? g.toNonIndexed() : g)));
  const edgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color(def.accent).multiplyScalar(1.4), transparent: true, opacity: 0.9, toneMapped: false });
  const edges = new THREE.LineSegments(merged, edgeMat);
  b.group.add(edges);
  const vertCount = merged.attributes.position.count;
  b.solids.forEach((m) => {
    if (m.material.isShaderMaterial) return;
    m.material.transparent = true;
    m.material.opacity = 0;
    m.userData.baseOpacity = 1;
  });
  b.group.visible = false;
  return { ...b, edges, edgeMat, vertCount, built: 0, def };
}

export function createStudio(canvas, { mobile, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const dpr = Math.min(window.devicePixelRatio, mobile ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const BG = new THREE.Color('#06060c');
  scene.background = BG;
  scene.fog = new THREE.Fog(BG, 14, 34);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;

  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);

  // luces de estudio
  scene.add(new THREE.HemisphereLight(0x8c8cff, 0x0a0a14, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
  key.shadow.bias = -0.0004;
  key.shadow.radius = 6;
  scene.add(key);
  const rim = new THREE.SpotLight(0x7c5cff, 120, 30, 0.6, 0.8, 1.5);
  rim.position.set(-6, 4, -5);
  scene.add(rim);
  const rim2 = new THREE.SpotLight(0x4de2ff, 80, 30, 0.6, 0.8, 1.5);
  rim2.position.set(7, 2, -4);
  scene.add(rim2);

  // suelo con rejilla que se desvanece
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { uColor: { value: new THREE.Color('#2a2c55') } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `
        uniform vec3 uColor; varying vec3 vW;
        float grid(vec2 p, float s){ vec2 g = abs(fract(p / s - 0.5) - 0.5) / fwidth(p / s); return 1.0 - min(min(g.x, g.y), 1.0); }
        void main(){
          float d = length(vW.xz - vec2(2.0, 0.0));
          float fade = 1.0 - smoothstep(3.0, 16.0, d);
          float g = grid(vW.xz, 1.0) * 0.5 + grid(vW.xz, 5.0) * 0.5;
          gl_FragColor = vec4(uColor * g, g * fade * 0.55);
        }`,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.6;
  scene.add(floor);
  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.45 }));
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.y = -2.59;
  shadowCatcher.receiveShadow = true;
  scene.add(shadowCatcher);

  // ───────── escenario: editor + objeto ─────────
  const stage = new THREE.Group();
  scene.add(stage);

  const PW = 5.4, PH = 3.5;
  const panel = new THREE.Group();
  panel.position.set(-1.2, 0.35, 0);
  panel.rotation.y = 0.32;
  stage.add(panel);
  const glass = new THREE.Mesh(
    new RoundedBoxGeometry(PW + 0.25, PH + 0.25, 0.12, 4, 0.12),
    new THREE.MeshPhysicalMaterial({ color: '#0c0f20', roughness: 0.18, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, transparent: true, opacity: 0.92 }),
  );
  glass.castShadow = true;
  panel.add(glass);

  const cv = document.createElement('canvas');
  cv.width = 1280;
  cv.height = 830;
  const ctx = cv.getContext('2d');
  const codeTex = new THREE.CanvasTexture(cv);
  codeTex.colorSpace = THREE.SRGBColorSpace;
  codeTex.anisotropy = 8;
  const codePlane = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: codeTex, toneMapped: false }));
  codePlane.position.z = 0.065;
  panel.add(codePlane);

  const buildables = SNIPPETS.map(makeBuildable);
  const objHolder = new THREE.Group();
  objHolder.position.set(2.6, 0.1, -1.3);
  stage.add(objHolder);
  buildables.forEach((b) => objHolder.add(b.group));

  // cabezal de construcción (punto brillante)
  const headTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(180,220,255,0.6)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: headTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  head.scale.setScalar(0.5);
  scene.add(head);

  // partículas de polvo
  const dustN = mobile ? 120 : 260;
  const dustPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) dustPos.set([(Math.random() - 0.5) * 18, Math.random() * 8 - 2.5, (Math.random() - 0.5) * 12 - 2], i * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.03, color: 0xb9a6ff, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(dust);

  // ───────── editor de código ─────────
  let active = -1;
  let typed = 0;
  let typingDone = false;
  let doneAt = 0;
  let pending = 0;
  const totals = SNIPPETS.map((s) => s.code.reduce((a, l) => a + l.length + 1, 0));

  function drawEditor(t) {
    const W = cv.width, H = cv.height;
    const snip = SNIPPETS[Math.max(active, 0)];
    ctx.fillStyle = '#0a0d1f';
    ctx.fillRect(0, 0, W, H);
    // barra de título
    ctx.fillStyle = '#0f1430';
    ctx.fillRect(0, 0, W, 50);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(28 + i * 26, 25, 8, 0, Math.PI * 2);
      ctx.fill();
    });
    // pestañas
    ctx.font = '500 19px "JetBrains Mono", monospace';
    let tx = 120;
    SNIPPETS.forEach((s) => {
      const w = ctx.measureText(s.file).width + 34;
      const on = s.file === snip.file;
      ctx.fillStyle = on ? '#0a0d1f' : 'transparent';
      ctx.fillRect(tx, 8, w, 42);
      if (on) {
        ctx.fillStyle = snip.accent;
        ctx.fillRect(tx, 8, w, 3);
      }
      ctx.fillStyle = on ? '#e6e9ff' : '#5c6890';
      ctx.fillText(s.file, tx + 17, 36);
      tx += w + 2;
    });
    // código
    ctx.font = '25px "JetBrains Mono", monospace';
    const lh = 38;
    let remaining = typed;
    const vis = [];
    for (const line of snip.code) {
      if (remaining <= 0) break;
      vis.push(line.slice(0, remaining));
      remaining -= line.length + 1;
    }
    vis.forEach((line, i) => {
      const y = 100 + i * lh;
      ctx.fillStyle = '#323a66';
      ctx.fillText(String(i + 1).padStart(2, ' '), 22, y);
      let x = 84;
      let last = 0;
      line.replace(TOKENS, (m, _g, off) => {
        const plain = line.slice(last, off);
        ctx.fillStyle = '#e6e9ff';
        ctx.fillText(plain, x, y);
        x += ctx.measureText(plain).width;
        ctx.fillStyle = tokenColor(m);
        ctx.fillText(m, x, y);
        x += ctx.measureText(m).width;
        last = off + m.length;
        return m;
      });
      const rest = line.slice(last);
      ctx.fillStyle = '#e6e9ff';
      ctx.fillText(rest, x, y);
      x += ctx.measureText(rest).width;
      if (i === vis.length - 1 && (!typingDone || Math.floor(t * 2) % 2 === 0)) {
        ctx.fillStyle = '#7cf3ff';
        ctx.fillRect(x + 3, y - 24, 3, 30);
      }
    });
    // minimapa
    snip.code.forEach((l, i) => {
      ctx.fillStyle = 'rgba(124,140,255,0.18)';
      ctx.fillRect(W - 110, 80 + i * 8, Math.min(l.length * 1.6, 80), 4);
    });
    // barra de estado
    ctx.fillStyle = typingDone ? '#12351f' : '#151a3a';
    ctx.fillRect(0, H - 44, W, 44);
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillStyle = '#9aa3d0';
    ctx.fillText(`⎇ main   ${snip.lang}   UTF-8`, 20, H - 15);
    const status = typingDone ? '✓ build ok · 0.42s' : `${'⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'[Math.floor(t * 12) % 10]} compiling…`;
    ctx.fillStyle = typingDone ? '#5cf2a6' : '#ffd479';
    const sw = ctx.measureText(status).width;
    ctx.fillText(status, W - sw - 20, H - 15);
    codeTex.needsUpdate = true;
  }

  function setSection(i) {
    if (i === active || i < 0 || i >= SNIPPETS.length) return;
    active = i;
    typed = 0;
    typingDone = false;
    pending = 0.35;
  }

  // ───────── postprocesado ─────────
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(dpr);
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.55, 0.5, 0.85));
  composer.addPass(new OutputPass());
  if (!mobile) composer.addPass(new SMAAPass(window.innerWidth * dpr, window.innerHeight * dpr));

  // ───────── cámara y layout ─────────
  const layout = () => {
    const narrow = window.innerWidth < 900;
    const sc = narrow ? Math.min(0.84, camera.aspect * 0.8) : 0.84;
    stage.scale.setScalar(sc);
    stage.position.set(narrow ? -0.25 * sc : 2.5, narrow ? 2.4 : 0.1, 0);
  };
  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
    layout();
  }
  resize();
  window.addEventListener('resize', resize);

  const mouse = new THREE.Vector2();
  const mouseT = new THREE.Vector2();
  window.addEventListener('pointermove', (e) => mouseT.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1));

  let progress = 0;
  let paused = false;
  let focus = 0, focusTarget = 0;
  const camPos = new THREE.Vector3();
  const camTgt = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const panelWorld = new THREE.Vector3();
  const panelNormal = new THREE.Vector3();
  const clock = new THREE.Clock();
  let typeAcc = 0;
  let intro = reducedMotion ? 1 : 0;

  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (paused) return;
    const t = clock.elapsedTime;
    const k = 1 - Math.pow(0.02, dt);
    intro = Math.min(1, intro + dt * 0.5);

    setSection(Math.min(SNIPPETS.length - 1, Math.max(0, Math.round(progress))));

    // escritura
    if (pending > 0) pending -= dt;
    else if (!typingDone) {
      typeAcc += dt;
      const step = reducedMotion ? 9999 : 1 / 70;
      while (typeAcc > step && typed < totals[active]) {
        typed += 1;
        typeAcc -= step;
      }
      if (typed >= totals[active]) {
        typingDone = true;
        doneAt = t;
      }
    }
    drawEditor(t);

    // construcción / destrucción de objetos
    buildables.forEach((b, i) => {
      const target = i === active ? (typingDone ? 1 : (typed / totals[i]) * 0.97) : 0;
      const speed = i === active ? 1 : 3;
      b.built += (target - b.built) * Math.min(1, k * speed * 1.6);
      if (i !== active && b.built < 0.003) b.built = 0;
      b.group.visible = b.built > 0.002;
      if (!b.group.visible) return;
      const n = Math.floor(b.vertCount * Math.min(1, b.built / 0.85) / 2) * 2;
      b.edges.geometry.setDrawRange(0, n);
      b.edgeMat.opacity = 0.9 - smooth(0.85, 1, b.built) * 0.6;
      const so = smooth(0.7, 1, b.built);
      b.solids.forEach((m) => {
        if (!m.material.isShaderMaterial) m.material.opacity = so;
      });
      b.tick?.(t, b.built);
      if (i === active && b.built < 0.84 && n > 1) {
        tmp.fromBufferAttribute(b.edges.geometry.attributes.position, n - 1);
        b.edges.localToWorld(tmp);
        head.position.copy(tmp);
        head.material.opacity = 1;
      }
    });
    if (buildables[active]?.built >= 0.84 || pending > 0) head.material.opacity *= 0.85;

    // movimiento suave del editor
    panel.position.y = 0.35 + Math.sin(t * 0.8) * 0.06;
    panel.rotation.x = Math.sin(t * 0.5) * 0.02;
    dust.rotation.y = t * 0.02;

    // cámara
    mouse.lerp(mouseT, k * 0.6);
    const ie = 1 - Math.pow(1 - intro, 3);
    camPos.set(mouse.x * 0.6, 0.9 + mouse.y * 0.35 + (1 - ie) * 2, 14.5 + (1 - ie) * 4);
    camTgt.set(0, 0.2, 0);
    focus += (focusTarget - focus) * k * 0.8;
    if (focus > 0.001) {
      const f = focus * focus * (3 - 2 * focus);
      panel.getWorldPosition(panelWorld);
      panelNormal.set(0, 0, 1).applyQuaternion(panel.getWorldQuaternion(new THREE.Quaternion()));
      tmp.copy(panelWorld).addScaledVector(panelNormal, 5.2);
      camPos.lerp(tmp, f);
      camTgt.lerp(panelWorld, f);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTgt);
    stage.rotation.y = mouse.x * 0.08;

    composer.render();
  }
  drawEditor(0);
  requestAnimationFrame(tick);

  return {
    setProgress(p) {
      progress = p;
    },
    focusScreen(on) {
      focusTarget = on ? 1 : 0;
    },
    setPaused(v) {
      paused = v;
      if (!v) clock.getDelta();
    },
  };
}
