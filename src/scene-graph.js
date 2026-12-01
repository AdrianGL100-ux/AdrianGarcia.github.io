import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ─────────────────────────────────────────────────────────────
//  "Arquitectura viva": un sistema distribuido en 3D. Los nodos son
//  servicios reales (API, BBDD, CI/CD, servidor de juego…) y por las
//  conexiones viajan paquetes de datos. Cada sección resalta una parte.
// ─────────────────────────────────────────────────────────────

export const NODES = [
  // clientes
  { id: 'web', name: 'Web App', tech: 'React · Next.js', p: [-7.2, 1.2, 0.4], desc: 'Interfaces web rápidas y cuidadas.' },
  { id: 'unity', name: 'Unity Client', tech: 'C# · Unity', p: [-7.2, -1.4, -0.4], game: true, desc: 'Clientes de juego: gameplay, UI y red.' },
  // borde
  { id: 'cdn', name: 'CDN', tech: 'edge cache', p: [-3.8, 2.6, -0.8], desc: 'Estáticos servidos desde el borde.' },
  { id: 'gw', name: 'API Gateway', tech: 'Node · Express', p: [-3.6, 0, 0.2], desc: 'Entrada única: auth, rate limit y routing.' },
  // servicios
  { id: 'auth', name: 'Auth', tech: 'JWT · OAuth', p: [0, 2.2, 0.3], desc: 'Autenticación y permisos.' },
  { id: 'api', name: 'Projects API', tech: 'Python · FastAPI', p: [0, 0, -0.3], desc: 'Lógica de negocio y endpoints REST.' },
  { id: 'game', name: 'Game Server', tech: 'WebSocket · C#', p: [0, -2.2, 0.4], game: true, desc: 'Partidas en tiempo real y sincronización.' },
  { id: 'worker', name: 'Worker', tech: 'jobs · cron', p: [3.4, -2.9, -0.5], desc: 'Tareas en segundo plano.' },
  // datos
  { id: 'pg', name: 'PostgreSQL', tech: 'SQL', p: [3.6, 2.4, -0.2], desc: 'Datos relacionales, consultas y migraciones.' },
  { id: 'redis', name: 'Redis', tech: 'cache · pub/sub', p: [3.8, 0.7, 0.5], desc: 'Caché y mensajería rápida.' },
  { id: 'queue', name: 'Queue', tech: 'RabbitMQ', p: [3.6, -1.1, -0.1], desc: 'Colas para desacoplar servicios.' },
  { id: 's3', name: 'Storage', tech: 'S3 · assets', p: [6.8, -2.2, 0.2], desc: 'Ficheros, builds y assets del juego.' },
  // devops
  { id: 'git', name: 'Git', tech: 'GitHub', p: [-3.8, 5.1, -0.6], desc: 'Control de versiones y code review.' },
  { id: 'ci', name: 'CI', tech: 'GitHub Actions', p: [-0.4, 5.4, -0.9], desc: 'Tests y builds automáticos en cada push.' },
  { id: 'reg', name: 'Registry', tech: 'Docker', p: [3, 5.2, -0.6], desc: 'Imágenes versionadas listas para desplegar.' },
  { id: 'deploy', name: 'Deploy', tech: 'Pages · VPS', p: [6.4, 4.4, -0.3], desc: 'Despliegue continuo a producción.' },
  // contacto
  { id: 'contact', name: 'Contact API', tech: 'POST /hello', p: [-0.6, -5.2, 0.3], desc: 'Tu mensaje entra por aquí.' },
  { id: 'inbox', name: 'Inbox', tech: 'Adrián', p: [3.4, -5.4, 0], desc: 'Respuesta media: < 24 h.' },
];

const EDGES = [
  ['web', 'cdn'],
  ['web', 'gw'],
  ['unity', 'gw'],
  ['unity', 'game'],
  ['gw', 'auth'],
  ['gw', 'api'],
  ['gw', 'game'],
  ['auth', 'pg'],
  ['api', 'pg'],
  ['api', 'redis'],
  ['api', 'queue'],
  ['game', 'redis'],
  ['queue', 'worker'],
  ['worker', 's3'],
  ['game', 'queue'],
  ['git', 'ci'],
  ['ci', 'reg'],
  ['reg', 'deploy'],
  ['deploy', 's3'],
  ['gw', 'contact'],
  ['contact', 'inbox'],
];

// qué nodos resalta cada sección (hero = todos)
const FOCUS = [
  null,
  ['web', 'cdn', 'gw', 'auth', 'api', 'pg'],
  ['git', 'ci', 'reg', 'deploy'],
  ['unity', 'game', 'web', 'api', 'gw'],
  ['pg', 'redis', 'queue', 'worker', 's3'],
  ['gw', 'contact', 'inbox'],
];

const ACCENT = new THREE.Color('#9d8cff');
const ACCENT_GAME = new THREE.Color('#ffb347');
const CYAN = new THREE.Color('#7cf3ff');
const DIM_LINE = new THREE.Color('#262b52');

function labelTexture(n) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 224;
  const x = c.getContext('2d');
  const acc = n.game ? '#ffb347' : '#9d8cff';
  // icono
  x.fillStyle = acc;
  x.globalAlpha = 0.16;
  x.beginPath();
  x.roundRect(28, 52, 120, 120, 26);
  x.fill();
  x.globalAlpha = 1;
  x.fillStyle = acc;
  x.font = '700 54px "JetBrains Mono", monospace';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const initials = n.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  x.fillText(initials, 88, 114);
  // textos
  x.textAlign = 'left';
  x.fillStyle = '#f1eeff';
  x.font = '700 44px "Manrope", "Segoe UI", sans-serif';
  x.fillText(n.name, 176, 96);
  x.fillStyle = '#b3afd6';
  x.font = '500 30px "JetBrains Mono", monospace';
  x.fillText(n.tech, 176, 146);
  // LED de estado
  x.fillStyle = '#5cf2a6';
  x.beginPath();
  x.arc(474, 44, 9, 0, Math.PI * 2);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function createGraph(canvas, { mobile, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const dpr = Math.min(window.devicePixelRatio, mobile ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const BG = new THREE.Color('#06060c');
  scene.background = BG;
  scene.fog = new THREE.Fog(BG, 16, 40);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;

  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0x9a9aff, 0x0a0a14, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 6, 8);
  scene.add(key);

  const graph = new THREE.Group();
  scene.add(graph);

  // ───────── nodos ─────────
  const boxGeo = new RoundedBoxGeometry(2.5, 1.1, 0.34, 4, 0.14);
  const labelGeo = new THREE.PlaneGeometry(2.4, 1.05);
  const byId = {};
  const nodeMeshes = [];
  NODES.forEach((n) => {
    const g = new THREE.Group();
    g.position.set(...n.p);
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#0e1024',
      roughness: 0.32,
      metalness: 0.55,
      clearcoat: 1,
      clearcoatRoughness: 0.2,
      emissive: n.game ? ACCENT_GAME : ACCENT,
      emissiveIntensity: 0,
      transparent: true,
      opacity: 1,
    });
    const box = new THREE.Mesh(boxGeo, mat);
    box.userData.node = n.id;
    g.add(box);
    const label = new THREE.Mesh(labelGeo, new THREE.MeshBasicMaterial({ map: labelTexture(n), transparent: true, toneMapped: false, depthWrite: false }));
    label.position.z = 0.18;
    g.add(label);
    // borde luminoso
    const edgeLine = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(2.5, 1.1, 0.34)),
      new THREE.LineBasicMaterial({ color: (n.game ? ACCENT_GAME : ACCENT).clone(), transparent: true, opacity: 0.25, toneMapped: false }),
    );
    g.add(edgeLine);
    graph.add(g);
    byId[n.id] = { n, g, box, mat, label, edgeLine, hl: 1, hlT: 1, hover: 0, hoverT: 0, phase: Math.random() * 6 };
    nodeMeshes.push(box);
  });

  // ───────── conexiones ─────────
  const edges = EDGES.map(([a, b]) => {
    const A = new THREE.Vector3(...byId[a].n.p);
    const B = new THREE.Vector3(...byId[b].n.p);
    const d = B.x - A.x;
    const horizontal = Math.abs(d) > 1.5;
    const sa = A.clone().add(new THREE.Vector3(horizontal ? Math.sign(d) * 1.25 : 0, horizontal ? 0 : Math.sign(B.y - A.y) * 0.55, 0));
    const sb = B.clone().add(new THREE.Vector3(horizontal ? -Math.sign(d) * 1.25 : 0, horizontal ? 0 : -Math.sign(B.y - A.y) * 0.55, 0));
    const k = horizontal ? Math.abs(d) * 0.45 : Math.abs(B.y - A.y) * 0.45;
    const c1 = sa.clone().add(horizontal ? new THREE.Vector3(Math.sign(d) * k, 0, 0.4) : new THREE.Vector3(0, Math.sign(B.y - A.y) * k, 0.4));
    const c2 = sb.clone().add(horizontal ? new THREE.Vector3(-Math.sign(d) * k, 0, 0.4) : new THREE.Vector3(0, -Math.sign(B.y - A.y) * k, 0.4));
    const curve = new THREE.CubicBezierCurve3(sa, c1, c2, sb);
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
    const mat = new THREE.LineBasicMaterial({ color: DIM_LINE.clone(), transparent: true, opacity: 0.9, toneMapped: false });
    const line = new THREE.Line(geo, mat);
    graph.add(line);
    const game = byId[a].n.game || byId[b].n.game;
    return { a, b, curve, mat, game, hl: 1, hlT: 1 };
  });

  // paquetes de datos
  const PER_EDGE = 2;
  const pulseGeo = new THREE.SphereGeometry(0.075, 10, 8);
  const pulseMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const pulses = new THREE.InstancedMesh(pulseGeo, pulseMat, edges.length * PER_EDGE);
  const pulseInfo = [];
  edges.forEach((e, i) => {
    for (let k = 0; k < PER_EDGE; k++) pulseInfo.push({ e: i, off: k / PER_EDGE + Math.random() * 0.2, speed: 0.16 + Math.random() * 0.12, dir: Math.random() < 0.2 ? -1 : 1 });
  });
  graph.add(pulses);

  // polvo de fondo
  const dustN = mobile ? 200 : 450;
  const dustPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) dustPos.set([(Math.random() - 0.5) * 40, (Math.random() - 0.5) * 24, -6 - Math.random() * 14], i * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.05, color: 0x8f86ff, transparent: true, opacity: 0.45, depthWrite: false }));
  scene.add(dust);

  // ───────── postprocesado ─────────
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(dpr);
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.65, 0.5, 0.82));
  composer.addPass(new OutputPass());
  if (!mobile) composer.addPass(new SMAAPass(window.innerWidth * dpr, window.innerHeight * dpr));

  // ───────── cámara ─────────
  let narrow = window.innerWidth < 900;
  function resize() {
    narrow = window.innerWidth < 900;
    camera.aspect = window.innerWidth / window.innerHeight;
    // en escritorio desplazamos la imagen a la derecha para dejar sitio al texto
    if (!narrow) camera.setViewOffset(window.innerWidth, window.innerHeight, -window.innerWidth * 0.14, 0, window.innerWidth, window.innerHeight);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
  }
  resize();
  window.addEventListener('resize', resize);

  const mouse = new THREE.Vector2();
  const mouseT = new THREE.Vector2();
  window.addEventListener('pointermove', (e) => mouseT.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1));

  let progress = 0;
  let paused = false;
  let focus = 0, focusT = 0;
  let hovered = null;
  const camTgt = new THREE.Vector3();
  const camTgtGoal = new THREE.Vector3();
  let camDist = 22, camDistGoal = 22;
  const tmp = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  const clock = new THREE.Clock();
  let intro = reducedMotion ? 1 : 0;
  let section = -1;

  function applySection(i) {
    if (i === section) return;
    section = i;
    const f = FOCUS[i];
    const set = f ? new Set(f) : null;
    Object.values(byId).forEach((o) => (o.hlT = !set || set.has(o.n.id) ? 1 : 0.18));
    edges.forEach((e) => (e.hlT = !set || (set.has(e.a) && set.has(e.b)) ? 1 : 0.12));
    if (set) {
      camTgtGoal.set(0, 0, 0);
      f.forEach((id) => camTgtGoal.add(tmp.set(...byId[id].n.p)));
      camTgtGoal.divideScalar(f.length);
      camDistGoal = narrow ? 24 : 19;
    } else {
      camTgtGoal.set(0, 0, 0);
      camDistGoal = narrow ? 36 : 29;
    }
  }
  applySection(0);
  camTgt.copy(camTgtGoal);
  camDist = camDistGoal;

  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (paused) return;
    const t = clock.elapsedTime;
    const k = 1 - Math.pow(0.03, dt);
    intro = Math.min(1, intro + dt * 0.45);
    const ie = 1 - Math.pow(1 - intro, 3);

    applySection(Math.min(FOCUS.length - 1, Math.max(0, Math.round(progress))));

    // nodos
    Object.values(byId).forEach((o) => {
      o.hl += (o.hlT - o.hl) * k;
      o.hoverT = hovered === o.n.id ? 1 : 0;
      o.hover += (o.hoverT - o.hover) * Math.min(1, k * 2);
      const on = Math.max(o.hl, o.hover);
      o.mat.emissiveIntensity = 0.04 + o.hover * 0.35 + (section > 0 && o.hlT === 1 ? 0.08 : 0);
      o.label.material.opacity = 0.2 + on * 0.8;
      o.mat.opacity = 0.35 + on * 0.65;
      o.edgeLine.material.opacity = 0.1 + on * 0.25 + o.hover * 0.6;
      o.g.position.y = o.n.p[1] + (reducedMotion ? 0 : Math.sin(t * 0.7 + o.phase) * 0.06);
      o.g.position.z = o.n.p[2] + o.hover * 0.5;
      const s = 0.94 + on * 0.06 + o.hover * 0.05;
      o.g.scale.setScalar(s * ie);
    });

    // conexiones
    edges.forEach((e) => {
      const hv = hovered && (e.a === hovered || e.b === hovered) ? 1 : 0;
      e.hl += (Math.max(e.hlT, hv) - e.hl) * k;
      const base = e.game ? ACCENT_GAME : ACCENT;
      e.mat.color.copy(DIM_LINE).lerp(base, 0.15 + e.hl * 0.55 + hv * 0.3);
      e.mat.opacity = 0.25 + e.hl * 0.6;
    });

    // paquetes
    pulseInfo.forEach((p, i) => {
      const e = edges[p.e];
      let u = (t * p.speed * (reducedMotion ? 0 : 1) + p.off) % 1;
      if (p.dir < 0) u = 1 - u;
      e.curve.getPoint(u, tmp);
      const sc = (0.5 + e.hl * 0.8) * Math.sin(u * Math.PI) * ie;
      m4.makeScale(sc, sc, sc).setPosition(tmp);
      pulses.setMatrixAt(i, m4);
      col.copy(e.game ? ACCENT_GAME : CYAN).multiplyScalar(0.6 + e.hl * 2.2);
      pulses.setColorAt(i, col);
    });
    pulses.instanceMatrix.needsUpdate = true;
    pulses.instanceColor.needsUpdate = true;

    // cámara
    mouse.lerp(mouseT, k * 0.6);
    camTgt.lerp(camTgtGoal, k * 0.8);
    camDist += (camDistGoal - camDist) * k * 0.8;
    focus += (focusT - focus) * k;
    const d = camDist * (1 - focus * 0.25) + (1 - ie) * 10;
    camera.position.set(camTgt.x + mouse.x * 1.6 + Math.sin(t * 0.12) * 0.8, camTgt.y + mouse.y * 1.1 + 1.2, camTgt.z + d);
    camera.lookAt(camTgt);
    graph.rotation.y = Math.sin(t * 0.1) * 0.08 + mouse.x * 0.06;
    graph.rotation.x = -mouse.y * 0.04;
    dust.rotation.z = t * 0.004;

    composer.render();
  }
  requestAnimationFrame(tick);

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  return {
    setProgress(p) {
      progress = p;
    },
    focusScreen(on) {
      focusT = on ? 1 : 0;
    },
    setPaused(v) {
      paused = v;
      if (!v) clock.getDelta();
    },
    // devuelve el nodo bajo el puntero (o null) y lo resalta
    hover(x, y) {
      if (x == null) {
        hovered = null;
        return null;
      }
      ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(nodeMeshes, false)[0];
      hovered = hit ? hit.object.userData.node : null;
      return hovered ? byId[hovered].n : null;
    },
  };
}
