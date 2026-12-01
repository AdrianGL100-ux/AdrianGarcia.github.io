import * as THREE from 'three';

// ─────────────────────────────────────────────────────────────
//  Partículas de código: miles de caracteres (0, 1, {, }, <, >, ;…)
//  que se transforman en una figura distinta en cada sección:
//  planeta de código → </> → grafo de git → mando → base de datos → @
//  Cada forma es un atributo del mismo BufferGeometry y el vertex shader
//  interpola entre ellas con uMorph.
// ─────────────────────────────────────────────────────────────

const SHAPE_COUNT = 6;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

// ───────── formas ─────────
function sphere(n) {
  const out = new Float32Array(n * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    const R = 1.65 + gauss() * 0.03;
    out.set([Math.cos(th) * r * R, y * R, Math.sin(th) * r * R], i * 3);
  }
  return out;
}

// Muestrea los píxeles de un dibujo en canvas y los convierte en puntos 3D
function fromCanvas(n, draw, width = 4.4, depth = 0.35) {
  const W = 640, H = 320;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.strokeStyle = '#fff';
  draw(x, W, H);
  const data = x.getImageData(0, 0, W, H).data;
  const pix = [];
  for (let py = 0; py < H; py += 2)
    for (let px = 0; px < W; px += 2) if (data[(py * W + px) * 4 + 3] > 128) pix.push(px, py);
  const out = new Float32Array(n * 3);
  const count = pix.length / 2;
  const s = width / W;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(Math.random() * count) * 2;
    out.set([(pix[k] - W / 2 + rand(-1, 1)) * s, (H / 2 - pix[k + 1] + rand(-1, 1)) * s, gauss() * depth], i * 3);
  }
  return out;
}

const glyphText = (txt, size) => (x, W, H) => {
  x.font = `700 ${size}px "JetBrains Mono", Consolas, monospace`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(txt, W / 2, H / 2 + 6);
};

function gitGraph(n) {
  // rama principal con commits, una rama de feature que sale y vuelve a entrar
  return fromCanvas(
    n,
    (x, W, H) => {
      x.lineWidth = 9;
      x.lineCap = 'round';
      const y0 = H * 0.62;
      x.beginPath();
      x.moveTo(40, y0);
      x.lineTo(W - 40, y0);
      x.stroke();
      x.beginPath();
      x.moveTo(170, y0);
      x.bezierCurveTo(230, y0, 230, H * 0.25, 300, H * 0.25);
      x.lineTo(430, H * 0.25);
      x.bezierCurveTo(500, H * 0.25, 500, y0, 560, y0);
      x.stroke();
      [70, 170, 270, 390, 470, 560, W - 50].forEach((cx) => {
        x.beginPath();
        x.arc(cx, y0, 22, 0, Math.PI * 2);
        x.fill();
      });
      [300, 365, 430].forEach((cx) => {
        x.beginPath();
        x.arc(cx, H * 0.25, 19, 0, Math.PI * 2);
        x.fill();
      });
    },
    4.8,
    0.25,
  );
}

function gamepad(n) {
  return fromCanvas(
    n,
    (x, W, H) => {
      const cx = W / 2, cy = H / 2 - 10;
      x.beginPath();
      x.roundRect(cx - 190, cy - 70, 380, 140, 70);
      x.fill();
      x.beginPath();
      x.ellipse(cx - 140, cy + 60, 65, 85, -0.35, 0, Math.PI * 2);
      x.fill();
      x.beginPath();
      x.ellipse(cx + 140, cy + 60, 65, 85, 0.35, 0, Math.PI * 2);
      x.fill();
      // botones recortados
      x.globalCompositeOperation = 'destination-out';
      x.fillRect(cx - 160, cy - 12, 70, 24);
      x.fillRect(cx - 137, cy - 35, 24, 70);
      [[120, -28], [150, 0], [120, 28], [90, 0]].forEach(([dx, dy]) => {
        x.beginPath();
        x.arc(cx + dx, cy + dy, 13, 0, Math.PI * 2);
        x.fill();
      });
      x.fillRect(cx - 30, cy - 30, 22, 10);
      x.fillRect(cx + 8, cy - 30, 22, 10);
      x.globalCompositeOperation = 'source-over';
    },
    4.4,
    0.45,
  );
}

function dbStack(n) {
  // tres discos apilados: el icono clásico de base de datos
  const out = new Float32Array(n * 3);
  const R = 1.25;
  for (let i = 0; i < n; i++) {
    const disk = i % 3;
    const yc = (disk - 1) * 0.95;
    const a = rand(0, Math.PI * 2);
    let x, y, z;
    if (Math.random() < 0.62) {
      // pared del cilindro
      x = Math.cos(a) * R;
      z = Math.sin(a) * R;
      y = yc + rand(-0.32, 0.32);
    } else {
      // tapa superior (elipse rellena hacia el borde)
      const rr = R * Math.sqrt(rand(0.55, 1));
      x = Math.cos(a) * rr;
      z = Math.sin(a) * rr;
      y = yc + 0.32;
    }
    out.set([x + gauss() * 0.02, y, z + gauss() * 0.02], i * 3);
  }
  return out;
}

// ───────── atlas de caracteres ─────────
const GLYPHS = ['0', '1', '{', '}', '<', '>', '/', ';', '=', '#', '(', ')', '*', '+', '[', ']'];
function glyphAtlas() {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S * 4;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.font = `600 ${S * 0.78}px "JetBrains Mono", Consolas, monospace`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  GLYPHS.forEach((g, i) => x.fillText(g, (i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2 + 2));
  const t = new THREE.CanvasTexture(c);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const vertexShader = /* glsl */ `
  attribute vec3 aS1;
  attribute vec3 aS2;
  attribute vec3 aS3;
  attribute vec3 aS4;
  attribute vec3 aS5;
  attribute float aRand;
  attribute float aGlyph;

  uniform float uMorph;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform vec3 uMouse;
  uniform float uMouseStrength;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlyph;

  float stage(float m, float i) {
    float t = clamp((m - i) * 1.35 - aRand * 0.35, 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
  }

  void main() {
    vec3 p = position;
    p = mix(p, aS1, stage(uMorph, 0.0));
    p = mix(p, aS2, stage(uMorph, 1.0));
    p = mix(p, aS3, stage(uMorph, 2.0));
    p = mix(p, aS4, stage(uMorph, 3.0));
    p = mix(p, aS5, stage(uMorph, 4.0));

    float f = fract(uMorph);
    float turb = sin(f * 3.14159);
    p += normalize(p + 0.0001) * turb * 0.5 * aRand;

    float ph = aRand * 6.2831;
    p += 0.03 * vec3(
      sin(uTime * 0.7 + ph + p.y * 2.0),
      cos(uTime * 0.6 + ph + p.x * 2.0),
      sin(uTime * 0.5 + ph + p.z * 2.0)
    );

    vec4 world = modelMatrix * vec4(p, 1.0);
    vec3 d = world.xyz - uMouse;
    float push = smoothstep(1.3, 0.0, length(d)) * uMouseStrength;
    world.xyz += normalize(d + 0.0001) * push * 0.6;

    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;
    float big = aGlyph >= 0.0 ? 2.3 : 1.0;
    gl_PointSize = uSize * uPixelRatio * big * (0.5 + aRand * 0.8) * (1.0 / -mv.z);

    vColor = mix(uColorA, uColorB, clamp(aRand * 0.7 + p.y * 0.25 + 0.15, 0.0, 1.0));
    vColor += push * 0.6;
    vAlpha = 0.35 + aRand * 0.45;
    vGlyph = aGlyph;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uOpacity;
  uniform sampler2D uAtlas;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlyph;
  void main() {
    float a;
    if (vGlyph >= 0.0) {
      float col = mod(vGlyph, 4.0);
      float row = floor(vGlyph / 4.0);
      vec2 uv = vec2((col + gl_PointCoord.x) / 4.0, 1.0 - (row + gl_PointCoord.y) / 4.0);
      a = texture2D(uAtlas, uv).a;
    } else {
      float d = length(gl_PointCoord - 0.5);
      a = pow(smoothstep(0.5, 0.0, d), 1.6);
    }
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor, a * vAlpha * uOpacity);
  }
`;

// paleta por sección (A = base, B = brillo)
const PALETTES = [
  ['#7c5cff', '#4de2ff'], // hero: planeta de código
  ['#35d0ba', '#b6ffdf'], // sobre mí: </>
  ['#ff8a3d', '#ffd166'], // trayectoria: git
  ['#ff5c8a', '#ffb347'], // proyectos: mando
  ['#4d8bff', '#9fd4ff'], // skills: base de datos
  ['#7c5cff', '#4de2ff'], // contacto: @
];

export function createParticles(canvas, { mobile, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  const dpr = Math.min(window.devicePixelRatio, mobile ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 7);

  const N = mobile ? 6000 : 13000;
  const geometry = new THREE.BufferGeometry();
  const shapes = [sphere(N), fromCanvas(N, glyphText('</>', 230), 4.6), gitGraph(N), gamepad(N), dbStack(N), fromCanvas(N, glyphText('@', 300), 3.2, 0.45)];
  geometry.setAttribute('position', new THREE.BufferAttribute(shapes[0], 3));
  for (let s = 1; s < SHAPE_COUNT; s++) geometry.setAttribute(`aS${s}`, new THREE.BufferAttribute(shapes[s], 3));
  const r = new Float32Array(N);
  const g = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    r[i] = Math.random();
    g[i] = Math.random() < 0.5 ? Math.floor(Math.random() * GLYPHS.length) : -1;
  }
  geometry.setAttribute('aRand', new THREE.BufferAttribute(r, 1));
  geometry.setAttribute('aGlyph', new THREE.BufferAttribute(g, 1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6);

  const uniforms = {
    uMorph: { value: 0 },
    uTime: { value: 0 },
    uSize: { value: mobile ? 32 : 28 },
    uPixelRatio: { value: dpr },
    uMouse: { value: new THREE.Vector3(99, 99, 99) },
    uMouseStrength: { value: 0 },
    uColorA: { value: new THREE.Color(PALETTES[0][0]) },
    uColorB: { value: new THREE.Color(PALETTES[0][1]) },
    uOpacity: { value: 0 },
    uAtlas: { value: glyphAtlas() },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const group = new THREE.Group();
  group.add(new THREE.Points(geometry, material));
  scene.add(group);

  // polvo de fondo
  const starCount = mobile ? 500 : 1200;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) starPos.set([rand(-14, 14), rand(-9, 9), rand(-12, -2)], i * 3);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.025, color: 0x9a8cff, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(stars);

  // posición de la figura en cada sección (el texto va a la izquierda en escritorio)
  const LAYOUTS = mobile
    ? [
        { x: 0, y: 0.7, s: 0.8, o: 1 },
        { x: 0, y: 0.2, s: 0.75, o: 0.45 },
        { x: 0, y: 0.2, s: 0.7, o: 0.45 },
        { x: 0, y: -0.9, s: 0.75, o: 0.45 },
        { x: 0, y: 0.2, s: 0.8, o: 0.45 },
        { x: 0, y: 1.5, s: 0.6, o: 0.4 },
      ]
    : [
        { x: 1.9, y: 0.1, s: 1, o: 1 },
        { x: 2.3, y: 0.1, s: 0.85, o: 0.85 },
        { x: 1.75, y: -0.2, s: 0.74, o: 0.6 },
        { x: 2.35, y: 1.25, s: 0.72, o: 0.75 },
        { x: 2.6, y: 0.2, s: 0.78, o: 0.7 },
        { x: 2.55, y: 1.35, s: 0.62, o: 0.6 },
      ];
  let progress = 0;
  const cur = { morph: 0, x: LAYOUTS[0].x, y: LAYOUTS[0].y, s: LAYOUTS[0].s };
  const colA = new THREE.Color();
  const colB = new THREE.Color();

  const mouse = new THREE.Vector2();
  const mouseNdc = new THREE.Vector2();
  let mouseActive = 0;
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const raycaster = new THREE.Raycaster();
  const hit = new THREE.Vector3();
  window.addEventListener('pointermove', (e) => {
    mouseNdc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    mouseActive = 1;
  });
  document.addEventListener('pointerleave', () => (mouseActive = 0));

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  let paused = false;
  let focus = 0, focusT = 0;

  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (paused) return;
    const t = clock.elapsedTime;
    const k = 1 - Math.pow(0.0015, dt);

    const p = Math.min(Math.max(progress, 0), SHAPE_COUNT - 1);
    const i0 = Math.floor(p), i1 = Math.min(SHAPE_COUNT - 1, i0 + 1), f = p - i0;
    const L0 = LAYOUTS[i0], L1 = LAYOUTS[i1];
    cur.morph += (p - cur.morph) * k * 0.9;
    cur.x += (L0.x + (L1.x - L0.x) * f - cur.x) * k;
    cur.y += (L0.y + (L1.y - L0.y) * f - cur.y) * k;
    cur.s += (L0.s + (L1.s - L0.s) * f - cur.s) * k;
    const op = L0.o + (L1.o - L0.o) * f;

    uniforms.uMorph.value = cur.morph;
    uniforms.uTime.value = reducedMotion ? 0 : t;
    uniforms.uOpacity.value += (op - uniforms.uOpacity.value) * k * 0.6;
    const pal = PALETTES[Math.round(p)];
    colA.set(pal[0]);
    colB.set(pal[1]);
    uniforms.uColorA.value.lerp(colA, k * 0.5);
    uniforms.uColorB.value.lerp(colB, k * 0.5);

    group.position.set(cur.x, cur.y, 0);
    group.scale.setScalar(cur.s);
    // la esfera gira entera; las figuras planas solo se balancean para que se lean
    const sphereW = Math.max(0, 1 - cur.morph);
    if (!reducedMotion) {
      group.rotation.y = sphereW * t * 0.15 + (1 - sphereW) * Math.sin(t * 0.35) * 0.35 + mouse.x * 0.25;
      group.rotation.x = Math.sin(t * 0.22) * 0.08 - mouse.y * 0.12;
      stars.rotation.y = t * 0.01;
    }

    mouse.lerp(mouseNdc, k * 0.5);
    focus += (focusT - focus) * k * 0.5;
    camera.position.x += (mouse.x * 0.3 - camera.position.x) * k * 0.4;
    camera.position.y += (mouse.y * 0.2 - camera.position.y) * k * 0.4;
    camera.position.z = 7 - focus * 2.5;
    camera.lookAt(0, 0, 0);

    raycaster.setFromCamera(mouseNdc, camera);
    if (raycaster.ray.intersectPlane(plane, hit)) uniforms.uMouse.value.lerp(hit, k);
    uniforms.uMouseStrength.value += (mouseActive * (mobile ? 0 : 1) - uniforms.uMouseStrength.value) * k * 0.3;

    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);

  return {
    setProgress(v) {
      progress = v;
    },
    focusScreen(on) {
      focusT = on ? 1 : 0;
    },
    setPaused(v) {
      paused = v;
      if (!v) clock.getDelta();
    },
  };
}
